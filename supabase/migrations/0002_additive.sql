  -- =============================================================================
  -- 0002_additive.sql
  -- Perubahan skema & RPC yang aman (backward-compatible) dan idempoten.
  -- Jalankan di Supabase SQL Editor sebelum memperbarui kode frontend.
  -- =============================================================================

  BEGIN;

  -- -----------------------------------------------------------------------------
  -- 1. Kolom baru & backfill kuota paket
  -- -----------------------------------------------------------------------------
  ALTER TABLE public.companies
    ADD COLUMN IF NOT EXISTS address TEXT,
    ADD COLUMN IF NOT EXISTS logo_url TEXT;

  ALTER TABLE public.companies
    ALTER COLUMN max_employees SET DEFAULT 15;

  UPDATE public.companies
  SET max_employees = CASE
    WHEN plan = 'starter' THEN 15
    ELSE 2147483647
  END;

  ALTER TABLE public.employees
    ADD COLUMN IF NOT EXISTS employment_type TEXT NOT NULL DEFAULT 'permanent',
    ADD COLUMN IF NOT EXISTS fixed_allowance BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fixed_deduction BIGINT NOT NULL DEFAULT 0;

  ALTER TABLE public.employees
    DROP CONSTRAINT IF EXISTS employees_employment_type_check;
  ALTER TABLE public.employees
    ADD CONSTRAINT employees_employment_type_check
    CHECK (employment_type IN ('permanent', 'contract', 'intern'));

  ALTER TABLE public.employees
    DROP CONSTRAINT IF EXISTS employees_fixed_allowance_check;
  ALTER TABLE public.employees
    ADD CONSTRAINT employees_fixed_allowance_check
    CHECK (fixed_allowance >= 0);

  ALTER TABLE public.employees
    DROP CONSTRAINT IF EXISTS employees_fixed_deduction_check;
  ALTER TABLE public.employees
    ADD CONSTRAINT employees_fixed_deduction_check
    CHECK (fixed_deduction >= 0);

  ALTER TABLE public.payroll_items
    ADD COLUMN IF NOT EXISTS overtime_bonus BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS other_deductions BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ref_number TEXT;

  ALTER TABLE public.payroll_items
    DROP CONSTRAINT IF EXISTS payroll_items_overtime_bonus_check;
  ALTER TABLE public.payroll_items
    ADD CONSTRAINT payroll_items_overtime_bonus_check
    CHECK (overtime_bonus >= 0);

  ALTER TABLE public.payroll_items
    DROP CONSTRAINT IF EXISTS payroll_items_other_deductions_check;
  ALTER TABLE public.payroll_items
    ADD CONSTRAINT payroll_items_other_deductions_check
    CHECK (other_deductions >= 0);

  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = 'public.payroll_items'::regclass
        AND conname = 'payroll_items_company_ref_number_key'
    ) THEN
      ALTER TABLE public.payroll_items
        ADD CONSTRAINT payroll_items_company_ref_number_key
        UNIQUE (company_id, ref_number);
    END IF;
  END $$;

  -- -----------------------------------------------------------------------------
  -- 2. Kuota paket: trigger BEFORE INSERT ON employees
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.enforce_employee_plan_quota()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_max_employees INTEGER;
    v_active_count  INTEGER;
  BEGIN
    IF COALESCE(NEW.status, 'active') <> 'active' THEN
      RETURN NEW;
    END IF;

    SELECT c.max_employees
    INTO v_max_employees
    FROM public.companies c
    WHERE c.id = NEW.company_id
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Perusahaan tidak ditemukan.';
    END IF;

    SELECT COUNT(*)
    INTO v_active_count
    FROM public.employees e
    WHERE e.company_id = NEW.company_id
      AND e.status = 'active';

    IF v_active_count >= v_max_employees THEN
      RAISE EXCEPTION 'Kuota karyawan paket tercapai. Upgrade paket untuk menambah karyawan.';
    END IF;

    RETURN NEW;
  END;
  $$;

  DROP TRIGGER IF EXISTS trg_enforce_employee_plan_quota ON public.employees;
  CREATE TRIGGER trg_enforce_employee_plan_quota
    BEFORE INSERT ON public.employees
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_employee_plan_quota();

  -- -----------------------------------------------------------------------------
  -- 3. register_company (backward-compatible 3 argumen + p_address opsional)
  -- -----------------------------------------------------------------------------
  DROP FUNCTION IF EXISTS public.register_company(TEXT, TEXT, TEXT);
  DROP FUNCTION IF EXISTS public.register_company(TEXT, TEXT, TEXT, TEXT);

  CREATE OR REPLACE FUNCTION public.register_company(
    p_company_name TEXT,
    p_industry TEXT,
    p_full_name TEXT,
    p_address TEXT DEFAULT NULL
  )
  RETURNS UUID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, auth
  AS $$
  DECLARE
    v_uid        UUID := auth.uid();
    v_email      TEXT;
    v_company_id UUID;
  BEGIN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'Autentikasi diperlukan untuk mendaftarkan perusahaan.';
    END IF;

    IF NULLIF(trim(p_company_name), '') IS NULL THEN
      RAISE EXCEPTION 'Nama perusahaan wajib diisi.';
    END IF;

    IF NULLIF(trim(p_full_name), '') IS NULL THEN
      RAISE EXCEPTION 'Nama lengkap pemilik wajib diisi.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
      RAISE EXCEPTION 'Akun ini sudah terdaftar pada sebuah perusahaan.';
    END IF;

    SELECT u.email INTO v_email
    FROM auth.users u
    WHERE u.id = v_uid;

    INSERT INTO public.companies (
      name,
      industry,
      address,
      plan,
      status,
      max_employees
    )
    VALUES (
      trim(p_company_name),
      NULLIF(trim(p_industry), ''),
      NULLIF(trim(p_address), ''),
      'starter',
      'active',
      15
    )
    RETURNING id INTO v_company_id;

    INSERT INTO public.profiles (
      id,
      company_id,
      full_name,
      email,
      role
    )
    VALUES (
      v_uid,
      v_company_id,
      trim(p_full_name),
      COALESCE(v_email, ''),
      'company_admin'
    );

    RETURN v_company_id;
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 4. generate_payroll_run(p_month, p_year)
  -- -----------------------------------------------------------------------------
  DROP FUNCTION IF EXISTS public.generate_payroll_run(INTEGER, INTEGER);

  CREATE OR REPLACE FUNCTION public.generate_payroll_run(
    p_month INTEGER,
    p_year INTEGER
  )
  RETURNS UUID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_uid             UUID := auth.uid();
    v_role            TEXT := public.get_my_role();
    v_company_id      UUID := public.get_my_company_id();
    v_company_status  TEXT;
    v_run_id          UUID;
    v_emp             RECORD;
    v_seq             INTEGER := 0;
    v_reimb_total     BIGINT;
    v_reimb_ids       UUID[];
    v_allowances      BIGINT;
    v_deductions      BIGINT;
    v_overtime_bonus  BIGINT := 0;
    v_other_deduct    BIGINT := 0;
    v_net_salary      BIGINT;
    v_ref_number      TEXT;
    v_item_id         UUID;
    v_total_disbursed BIGINT := 0;
  BEGIN
    IF v_uid IS NULL OR v_role <> 'company_admin' THEN
      RAISE EXCEPTION 'Hanya company_admin yang dapat menjalankan siklus payroll.';
    END IF;

    IF v_company_id IS NULL THEN
      RAISE EXCEPTION 'Perusahaan tidak ditemukan atau akses ditangguhkan.';
    END IF;

    SELECT c.status INTO v_company_status
    FROM public.companies c
    WHERE c.id = v_company_id;

    IF v_company_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Perusahaan berstatus suspended dan tidak dapat menjalankan payroll.';
    END IF;

    IF p_month IS NULL OR p_month < 1 OR p_month > 12 OR p_year IS NULL OR p_year < 2000 OR p_year > 2100 THEN
      RAISE EXCEPTION 'Periode bulan/tahun payroll tidak valid.';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.payroll_runs pr
      WHERE pr.company_id = v_company_id
        AND pr.period_month = p_month
        AND pr.period_year = p_year
    ) THEN
      RAISE EXCEPTION 'Siklus payroll untuk periode %/% sudah dibuat.', p_month, p_year;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.employees e
      WHERE e.company_id = v_company_id
        AND e.status = 'active'
    ) THEN
      RAISE EXCEPTION 'Belum ada karyawan aktif untuk diproses pada siklus payroll.';
    END IF;

    INSERT INTO public.payroll_runs (
      company_id,
      period_month,
      period_year,
      status,
      total_disbursed,
      created_by
    )
    VALUES (
      v_company_id,
      p_month,
      p_year,
      'draft',
      0,
      v_uid
    )
    RETURNING id INTO v_run_id;

    FOR v_emp IN
      SELECT e.*
      FROM public.employees e
      WHERE e.company_id = v_company_id
        AND e.status = 'active'
      ORDER BY e.employee_code ASC, e.full_name ASC, e.id ASC
    LOOP
      v_seq := v_seq + 1;

      -- Kunci & tarik klaim reimbursement approved yang belum terikat ke slip mana pun
      WITH locked_reimbs AS (
        SELECT r.id, r.amount
        FROM public.reimbursements r
        WHERE r.company_id = v_company_id
          AND r.employee_id = v_emp.id
          AND r.status = 'approved'
          AND r.payroll_item_id IS NULL
        FOR UPDATE
      )
      SELECT
        COALESCE(SUM(lr.amount), 0),
        COALESCE(ARRAY_AGG(lr.id), ARRAY[]::UUID[])
      INTO v_reimb_total, v_reimb_ids
      FROM locked_reimbs lr;

      v_allowances     := COALESCE(v_emp.fixed_allowance, 0);
      v_deductions     := COALESCE(v_emp.fixed_deduction, 0);
      v_overtime_bonus := 0;
      v_other_deduct   := 0;

      v_net_salary :=
        v_emp.base_salary
        + v_allowances
        + v_overtime_bonus
        + v_reimb_total
        - v_deductions
        - v_other_deduct;

      IF v_net_salary < 0 THEN
        RAISE EXCEPTION 'Take Home Pay bernilai negatif untuk karyawan % (%). Periksa nominal potongan.',
          v_emp.full_name, v_emp.employee_code;
      END IF;

      v_ref_number :=
        'MNR-' || to_char(make_date(p_year, p_month, 1), 'YYYYMM') || '-' || lpad(v_seq::TEXT, 4, '0');

      INSERT INTO public.payroll_items (
        company_id,
        payroll_run_id,
        employee_id,
        base_salary,
        allowances,
        overtime_bonus,
        reimbursement_total,
        deductions,
        other_deductions,
        net_salary,
        ref_number,
        snapshot_bank_name,
        snapshot_bank_account
      )
      VALUES (
        v_company_id,
        v_run_id,
        v_emp.id,
        v_emp.base_salary,
        v_allowances,
        v_overtime_bonus,
        v_reimb_total,
        v_deductions,
        v_other_deduct,
        v_net_salary,
        v_ref_number,
        v_emp.bank_name,
        v_emp.bank_account_number
      )
      RETURNING id INTO v_item_id;

      IF cardinality(v_reimb_ids) > 0 THEN
        UPDATE public.reimbursements r
        SET payroll_item_id = v_item_id
        WHERE r.id = ANY(v_reimb_ids)
          AND r.company_id = v_company_id
          AND r.status = 'approved'
          AND r.payroll_item_id IS NULL;
      END IF;

      v_total_disbursed := v_total_disbursed + v_net_salary;
    END LOOP;

    UPDATE public.payroll_runs
    SET total_disbursed = v_total_disbursed
    WHERE id = v_run_id;

    INSERT INTO public.audit_logs (
      company_id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    )
    VALUES (
      v_company_id,
      v_uid,
      'GENERATE_PAYROLL_RUN',
      'payroll_runs',
      v_run_id,
      NULL,
      jsonb_build_object(
        'period_month', p_month,
        'period_year', p_year,
        'total_disbursed', v_total_disbursed,
        'item_count', v_seq
      )
    );

    RETURN v_run_id;
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 5. update_payroll_item_adjustment
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.update_payroll_item_adjustment(
    p_item_id UUID,
    p_overtime_bonus BIGINT,
    p_other_deductions BIGINT
  )
  RETURNS VOID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_uid              UUID := auth.uid();
    v_role             TEXT := public.get_my_role();
    v_company_id       UUID := public.get_my_company_id();
    v_run_id           UUID;
    v_base_salary      BIGINT;
    v_allowances       BIGINT;
    v_reimb_total      BIGINT;
    v_deductions       BIGINT;
    v_old_overtime     BIGINT;
    v_old_other_deduct BIGINT;
    v_old_net          BIGINT;
    v_run_status       TEXT;
    v_new_net          BIGINT;
    v_run_total        BIGINT;
  BEGIN
    IF v_uid IS NULL OR v_role <> 'company_admin' OR v_company_id IS NULL THEN
      RAISE EXCEPTION 'Akses ditolak untuk penyesuaian slip gaji.';
    END IF;

    IF p_overtime_bonus IS NULL OR p_overtime_bonus < 0 OR p_other_deductions IS NULL OR p_other_deductions < 0 THEN
      RAISE EXCEPTION 'Lembur/bonus dan potongan lain tidak boleh bernilai negatif.';
    END IF;

    SELECT
      pi.payroll_run_id,
      pi.base_salary,
      pi.allowances,
      pi.reimbursement_total,
      pi.deductions,
      pi.overtime_bonus,
      pi.other_deductions,
      pi.net_salary,
      pr.status::TEXT
    INTO
      v_run_id,
      v_base_salary,
      v_allowances,
      v_reimb_total,
      v_deductions,
      v_old_overtime,
      v_old_other_deduct,
      v_old_net,
      v_run_status
    FROM public.payroll_items pi
    JOIN public.payroll_runs pr ON pr.id = pi.payroll_run_id
    WHERE pi.id = p_item_id
      AND pi.company_id = v_company_id
    FOR UPDATE OF pi;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Baris payroll tidak ditemukan pada perusahaan Anda.';
    END IF;

    IF v_run_status <> 'draft' THEN
      RAISE EXCEPTION 'Siklus payroll berstatus % sudah terkunci dan tidak dapat diubah.', v_run_status;
    END IF;

    v_new_net :=
      v_base_salary
      + v_allowances
      + p_overtime_bonus
      + v_reimb_total
      - v_deductions
      - p_other_deductions;

    IF v_new_net < 0 THEN
      RAISE EXCEPTION 'Take Home Pay setelah penyesuaian tidak boleh bernilai negatif.';
    END IF;

    UPDATE public.payroll_items
    SET overtime_bonus   = p_overtime_bonus,
        other_deductions = p_other_deductions,
        net_salary       = v_new_net
    WHERE id = p_item_id;

    SELECT COALESCE(SUM(pi.net_salary), 0)
    INTO v_run_total
    FROM public.payroll_items pi
    WHERE pi.payroll_run_id = v_run_id;

    UPDATE public.payroll_runs
    SET total_disbursed = v_run_total
    WHERE id = v_run_id;

    INSERT INTO public.audit_logs (
      company_id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    )
    VALUES (
      v_company_id,
      v_uid,
      'ADJUST_PAYROLL_ITEM',
      'payroll_items',
      p_item_id,
      jsonb_build_object(
        'overtime_bonus', v_old_overtime,
        'other_deductions', v_old_other_deduct,
        'net_salary', v_old_net
      ),
      jsonb_build_object(
        'overtime_bonus', p_overtime_bonus,
        'other_deductions', p_other_deductions,
        'net_salary', v_new_net
      )
    );
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 6. update_company_profile
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.update_company_profile(
    p_name TEXT,
    p_industry TEXT,
    p_address TEXT,
    p_logo_url TEXT
  )
  RETURNS VOID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_uid        UUID := auth.uid();
    v_role       TEXT := public.get_my_role();
    v_company_id UUID := public.get_my_company_id();
    v_status     TEXT;
  BEGIN
    IF v_uid IS NULL OR v_role <> 'company_admin' OR v_company_id IS NULL THEN
      RAISE EXCEPTION 'Hanya company_admin aktif yang dapat mengubah profil perusahaan.';
    END IF;

    SELECT c.status INTO v_status
    FROM public.companies c
    WHERE c.id = v_company_id;

    IF v_status IS DISTINCT FROM 'active' THEN
      RAISE EXCEPTION 'Perusahaan sedang ditangguhkan.';
    END IF;

    IF NULLIF(trim(p_name), '') IS NULL THEN
      RAISE EXCEPTION 'Nama perusahaan tidak boleh kosong.';
    END IF;

    UPDATE public.companies
    SET name     = trim(p_name),
        industry = NULLIF(trim(p_industry), ''),
        address  = NULLIF(trim(p_address), ''),
        logo_url = NULLIF(trim(p_logo_url), '')
    WHERE id = v_company_id;
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 7. RPC Superadmin
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.set_tenant_status(
    p_company_id UUID,
    p_status TEXT
  )
  RETURNS VOID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_uid        UUID := auth.uid();
    v_old_status TEXT;
  BEGIN
    IF v_uid IS NULL OR public.get_my_role() <> 'superadmin' THEN
      RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah status tenant.';
    END IF;

    IF p_status NOT IN ('active', 'suspended') THEN
      RAISE EXCEPTION 'Status tenant tidak valid. Gunakan active atau suspended.';
    END IF;

    SELECT c.status INTO v_old_status
    FROM public.companies c
    WHERE c.id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Tenant perusahaan tidak ditemukan.';
    END IF;

    UPDATE public.companies
    SET status = p_status
    WHERE id = p_company_id;

    INSERT INTO public.audit_logs (
      company_id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    )
    VALUES (
      p_company_id,
      v_uid,
      'SET_TENANT_STATUS',
      'companies',
      p_company_id,
      jsonb_build_object('status', v_old_status),
      jsonb_build_object('status', p_status)
    );
  END;
  $$;

  CREATE OR REPLACE FUNCTION public.set_tenant_plan(
    p_company_id UUID,
    p_plan TEXT
  )
  RETURNS VOID
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_uid          UUID := auth.uid();
    v_old_plan     TEXT;
    v_old_max      INTEGER;
    v_new_max      INTEGER;
    v_active_count INTEGER;
  BEGIN
    IF v_uid IS NULL OR public.get_my_role() <> 'superadmin' THEN
      RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah paket tenant.';
    END IF;

    IF p_plan NOT IN ('starter', 'pro', 'enterprise') THEN
      RAISE EXCEPTION 'Paket tidak valid. Gunakan starter, pro, atau enterprise.';
    END IF;

    SELECT c.plan, c.max_employees
    INTO v_old_plan, v_old_max
    FROM public.companies c
    WHERE c.id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Tenant perusahaan tidak ditemukan.';
    END IF;

    v_new_max := CASE WHEN p_plan = 'starter' THEN 15 ELSE 2147483647 END;

    IF p_plan = 'starter' THEN
      SELECT COUNT(*)
      INTO v_active_count
      FROM public.employees e
      WHERE e.company_id = p_company_id
        AND e.status = 'active';

      IF v_active_count > 15 THEN
        RAISE EXCEPTION 'Tidak dapat downgrade ke Starter karena tenant memiliki % karyawan aktif (maks. 15).',
          v_active_count;
      END IF;
    END IF;

    UPDATE public.companies
    SET plan          = p_plan,
        max_employees = v_new_max
    WHERE id = p_company_id;

    INSERT INTO public.audit_logs (
      company_id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    )
    VALUES (
      p_company_id,
      v_uid,
      'SET_TENANT_PLAN',
      'companies',
      p_company_id,
      jsonb_build_object('plan', v_old_plan, 'max_employees', v_old_max),
      jsonb_build_object('plan', p_plan, 'max_employees', v_new_max)
    );
  END;
  $$;

  CREATE OR REPLACE FUNCTION public.get_tenants_overview()
  RETURNS TABLE (
    id UUID,
    name TEXT,
    industry TEXT,
    plan TEXT,
    status TEXT,
    max_employees INTEGER,
    employee_count BIGINT,
    created_at TIMESTAMPTZ
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  BEGIN
    IF auth.uid() IS NULL OR public.get_my_role() <> 'superadmin' THEN
      RAISE EXCEPTION 'Hanya superadmin yang dapat mengakses ringkasan tenant.';
    END IF;

    RETURN QUERY
    SELECT
      c.id,
      c.name::TEXT,
      c.industry::TEXT,
      c.plan::TEXT,
      c.status::TEXT,
      c.max_employees::INTEGER,
      COUNT(e.id) FILTER (WHERE e.status = 'active') AS employee_count,
      c.created_at
    FROM public.companies c
    LEFT JOIN public.employees e ON e.company_id = c.id
    GROUP BY c.id, c.name, c.industry, c.plan, c.status, c.max_employees, c.created_at
    ORDER BY c.created_at DESC;
  END;
  $$;

  CREATE OR REPLACE FUNCTION public.get_global_saas_metrics()
  RETURNS JSONB
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_total_companies     BIGINT;
    v_active_companies    BIGINT;
    v_suspended_companies BIGINT;
    v_total_employees     BIGINT;
    v_plan_counts         JSONB;
    v_signups_6m          JSONB;
    v_recent_companies    JSONB;
    v_largest_companies   JSONB;
  BEGIN
    IF auth.uid() IS NULL OR public.get_my_role() <> 'superadmin' THEN
      RAISE EXCEPTION 'Hanya superadmin yang dapat mengakses metrik global SaaS.';
    END IF;

    SELECT
      COUNT(*),
      COUNT(*) FILTER (WHERE c.status = 'active'),
      COUNT(*) FILTER (WHERE c.status = 'suspended'),
      jsonb_build_object(
        'starter', COUNT(*) FILTER (WHERE c.plan = 'starter'),
        'pro', COUNT(*) FILTER (WHERE c.plan = 'pro'),
        'enterprise', COUNT(*) FILTER (WHERE c.plan = 'enterprise')
      )
    INTO
      v_total_companies,
      v_active_companies,
      v_suspended_companies,
      v_plan_counts
    FROM public.companies c;

    SELECT COUNT(*)
    INTO v_total_employees
    FROM public.employees e
    WHERE e.status = 'active';

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'month', EXTRACT(MONTH FROM m.month_start)::INTEGER,
          'year', EXTRACT(YEAR FROM m.month_start)::INTEGER,
          'count', COALESCE(cnt.total, 0)
        )
        ORDER BY m.month_start ASC
      ),
      '[]'::JSONB
    )
    INTO v_signups_6m
    FROM generate_series(
      date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
      date_trunc('month', CURRENT_DATE),
      INTERVAL '1 month'
    ) AS m(month_start)
    LEFT JOIN (
      SELECT date_trunc('month', c.created_at) AS reg_month, COUNT(*) AS total
      FROM public.companies c
      GROUP BY 1
    ) cnt ON cnt.reg_month = m.month_start;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'name', r.name,
          'created_at', r.created_at,
          'plan', r.plan,
          'employee_count', r.employee_count
        )
        ORDER BY r.created_at DESC
      ),
      '[]'::JSONB
    )
    INTO v_recent_companies
    FROM (
      SELECT
        c.id,
        c.name,
        c.created_at,
        c.plan,
        COUNT(e.id) FILTER (WHERE e.status = 'active') AS employee_count
      FROM public.companies c
      LEFT JOIN public.employees e ON e.company_id = c.id
      GROUP BY c.id, c.name, c.created_at, c.plan
      ORDER BY c.created_at DESC
      LIMIT 5
    ) r;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'name', l.name,
          'plan', l.plan,
          'employee_count', l.employee_count
        )
        ORDER BY l.employee_count DESC, l.name ASC
      ),
      '[]'::JSONB
    )
    INTO v_largest_companies
    FROM (
      SELECT
        c.id,
        c.name,
        c.plan,
        COUNT(e.id) FILTER (WHERE e.status = 'active') AS employee_count
      FROM public.companies c
      LEFT JOIN public.employees e ON e.company_id = c.id
      GROUP BY c.id, c.name, c.plan
      ORDER BY employee_count DESC, c.name ASC
      LIMIT 3
    ) l;

    RETURN jsonb_build_object(
      'total_companies', v_total_companies,
      'active_companies', v_active_companies,
      'suspended_companies', v_suspended_companies,
      'total_employees', v_total_employees,
      'plan_counts', v_plan_counts,
      'signups_6m', v_signups_6m,
      'recent_companies', v_recent_companies,
      'largest_companies', v_largest_companies
    );
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 8. RPC Admin: get_admin_dashboard_kpi(p_month, p_year)
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.get_admin_dashboard_kpi(
    p_month INTEGER,
    p_year INTEGER
  )
  RETURNS JSONB
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_company_id     UUID := public.get_my_company_id();
    v_target_date    DATE;
    v_prev_date      DATE;
    v_current_total  BIGINT := 0;
    v_previous_total BIGINT := 0;
    v_pending_claims BIGINT := 0;
    v_employee_count BIGINT := 0;
    v_quota          INTEGER := 15;
    v_plan           TEXT := 'starter';
    v_trend_6m       JSONB;
    v_dept_cost      JSONB;
    v_has_run        BOOLEAN := FALSE;
  BEGIN
    IF auth.uid() IS NULL OR public.get_my_role() <> 'company_admin' OR v_company_id IS NULL THEN
      RAISE EXCEPTION 'Hanya company_admin aktif yang dapat mengakses KPI dashboard.';
    END IF;

    IF p_month IS NULL OR p_month < 1 OR p_month > 12 OR p_year IS NULL OR p_year < 2000 OR p_year > 2100 THEN
      RAISE EXCEPTION 'Parameter bulan/tahun tidak valid.';
    END IF;

    v_target_date := make_date(p_year, p_month, 1);
    v_prev_date   := (v_target_date - INTERVAL '1 month')::DATE;

    SELECT c.max_employees, c.plan
    INTO v_quota, v_plan
    FROM public.companies c
    WHERE c.id = v_company_id;

    SELECT COALESCE(SUM(pr.total_disbursed), 0)
    INTO v_current_total
    FROM public.payroll_runs pr
    WHERE pr.company_id = v_company_id
      AND pr.period_month = p_month
      AND pr.period_year = p_year;

    SELECT EXISTS (
      SELECT 1
      FROM public.payroll_runs pr
      WHERE pr.company_id = v_company_id
        AND pr.period_month = p_month
        AND pr.period_year = p_year
    )
    INTO v_has_run;

    SELECT COALESCE(SUM(pr.total_disbursed), 0)
    INTO v_previous_total
    FROM public.payroll_runs pr
    WHERE pr.company_id = v_company_id
      AND pr.period_month = EXTRACT(MONTH FROM v_prev_date)::INTEGER
      AND pr.period_year = EXTRACT(YEAR FROM v_prev_date)::INTEGER;

    SELECT COUNT(*)
    INTO v_pending_claims
    FROM public.reimbursements r
    WHERE r.company_id = v_company_id
      AND r.status = 'pending';

    SELECT COUNT(*)
    INTO v_employee_count
    FROM public.employees e
    WHERE e.company_id = v_company_id
      AND e.status = 'active';

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'month', EXTRACT(MONTH FROM m.month_start)::INTEGER,
          'year', EXTRACT(YEAR FROM m.month_start)::INTEGER,
          'total', COALESCE(pr.total_disbursed, 0)
        )
        ORDER BY m.month_start ASC
      ),
      '[]'::JSONB
    )
    INTO v_trend_6m
    FROM generate_series(
      v_target_date - INTERVAL '5 months',
      v_target_date,
      INTERVAL '1 month'
    ) AS m(month_start)
    LEFT JOIN public.payroll_runs pr
      ON pr.company_id = v_company_id
    AND pr.period_month = EXTRACT(MONTH FROM m.month_start)::INTEGER
    AND pr.period_year = EXTRACT(YEAR FROM m.month_start)::INTEGER;

    IF v_has_run THEN
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'department', dc.department,
            'employee_count', dc.employee_count,
            'total', dc.total
          )
          ORDER BY dc.total DESC, dc.department ASC
        ),
        '[]'::JSONB
      )
      INTO v_dept_cost
      FROM (
        SELECT
          COALESCE(d.name, 'Tanpa Departemen') AS department,
          COUNT(pi.id) AS employee_count,
          COALESCE(SUM(pi.net_salary), 0) AS total
        FROM public.payroll_items pi
        JOIN public.payroll_runs pr ON pr.id = pi.payroll_run_id
        JOIN public.employees e ON e.id = pi.employee_id
        LEFT JOIN public.departments d ON d.id = e.department_id
        WHERE pr.company_id = v_company_id
          AND pr.period_month = p_month
          AND pr.period_year = p_year
        GROUP BY COALESCE(d.name, 'Tanpa Departemen')
      ) dc;
    ELSE
      SELECT COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'department', dc.department,
            'employee_count', dc.employee_count,
            'total', dc.total
          )
          ORDER BY dc.total DESC, dc.department ASC
        ),
        '[]'::JSONB
      )
      INTO v_dept_cost
      FROM (
        SELECT
          COALESCE(d.name, 'Tanpa Departemen') AS department,
          COUNT(e.id) AS employee_count,
          COALESCE(SUM(e.base_salary + e.fixed_allowance), 0) AS total
        FROM public.employees e
        LEFT JOIN public.departments d ON d.id = e.department_id
        WHERE e.company_id = v_company_id
          AND e.status = 'active'
        GROUP BY COALESCE(d.name, 'Tanpa Departemen')
      ) dc;
    END IF;

    RETURN jsonb_build_object(
      'current_total', v_current_total,
      'previous_total', v_previous_total,
      'pending_claims', v_pending_claims,
      'employee_count', v_employee_count,
      'quota', v_quota,
      'plan', v_plan,
      'trend_6m', v_trend_6m,
      'dept_cost', v_dept_cost
    );
  END;
  $$;

  -- -----------------------------------------------------------------------------
  -- 9. RPC get_my_company_status() — tetap dapat dibaca meski tenant suspended
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.get_my_company_status()
  RETURNS TABLE (
    company_id UUID,
    name TEXT,
    status TEXT,
    plan TEXT
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT
      c.id AS company_id,
      c.name::TEXT,
      c.status::TEXT,
      c.plan::TEXT
    FROM public.profiles p
    JOIN public.companies c ON c.id = p.company_id
    WHERE p.id = auth.uid()
    LIMIT 1;
  $$;

  -- -----------------------------------------------------------------------------
  -- 10. Audit reimbursement: AFTER UPDATE ON reimbursements
  -- -----------------------------------------------------------------------------
  CREATE OR REPLACE FUNCTION public.audit_reimbursement_decision()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_action TEXT;
  BEGIN
    IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
      RETURN NEW;
    END IF;

    -- Status 'paid' sudah diaudit saat mark_payroll_paid
    IF NEW.status NOT IN ('approved', 'rejected') THEN
      RETURN NEW;
    END IF;

    v_action := CASE
      WHEN NEW.status = 'approved' THEN 'REIMBURSEMENT_APPROVED'
      ELSE 'REIMBURSEMENT_REJECTED'
    END;

    INSERT INTO public.audit_logs (
      company_id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data
    )
    VALUES (
      NEW.company_id,
      COALESCE(auth.uid(), NEW.reviewed_by),
      v_action,
      'reimbursements',
      NEW.id,
      jsonb_build_object(
        'status', OLD.status,
        'amount', OLD.amount,
        'employee_id', OLD.employee_id
      ),
      jsonb_build_object(
        'status', NEW.status,
        'amount', NEW.amount,
        'employee_id', NEW.employee_id
      )
    );

    RETURN NEW;
  END;
  $$;

  DROP TRIGGER IF EXISTS trg_audit_reimbursement_decision ON public.reimbursements;
  CREATE TRIGGER trg_audit_reimbursement_decision
    AFTER UPDATE ON public.reimbursements
    FOR EACH ROW
    EXECUTE FUNCTION public.audit_reimbursement_decision();

  -- -----------------------------------------------------------------------------
  -- 11. Hak eksekusi RPC (REVOKE PUBLIC/anon, GRANT authenticated)
  --     Catatan: jangan ubah get_my_company_id() & get_my_role()
  -- -----------------------------------------------------------------------------
  REVOKE EXECUTE ON FUNCTION public.register_company(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.register_company(TEXT, TEXT, TEXT, TEXT) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.generate_payroll_run(INTEGER, INTEGER) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.generate_payroll_run(INTEGER, INTEGER) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.mark_payroll_paid(UUID) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.mark_payroll_paid(UUID) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.update_payroll_item_adjustment(UUID, BIGINT, BIGINT) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.update_payroll_item_adjustment(UUID, BIGINT, BIGINT) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.update_company_profile(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.update_company_profile(TEXT, TEXT, TEXT, TEXT) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.set_tenant_status(UUID, TEXT) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.set_tenant_status(UUID, TEXT) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.set_tenant_plan(UUID, TEXT) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.set_tenant_plan(UUID, TEXT) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.get_tenants_overview() FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.get_tenants_overview() TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.get_global_saas_metrics() FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.get_global_saas_metrics() TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_kpi(INTEGER, INTEGER) FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.get_admin_dashboard_kpi(INTEGER, INTEGER) TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.get_my_company_status() FROM PUBLIC, anon;
  GRANT  EXECUTE ON FUNCTION public.get_my_company_status() TO authenticated;

  -- -----------------------------------------------------------------------------
  -- 12. Storage bucket receipts: private + batas ukuran 5MB & MIME tervalidasi
  -- -----------------------------------------------------------------------------
  UPDATE storage.buckets
  SET public             = FALSE,
      file_size_limit    = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  WHERE id = 'receipts';

  COMMIT;
