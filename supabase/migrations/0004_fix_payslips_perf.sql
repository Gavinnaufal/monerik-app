-- =============================================================================
-- 0004_fix_payslips_perf.sql
-- Perbaikan akses slip gaji karyawan tanpa membuka tabel payroll_runs/total_disbursed,
-- perluasan get_my_company_status(), serta indeks FK/filter untuk performa RLS.
-- Aman dijalankan secara idempoten baik sebelum maupun sesudah 0003_hardening.sql.
-- Catatan urutan: jika 0003_hardening.sql belum dijalankan di DB, jalankan 0003
-- terlebih dahulu baru 0004 (atau jalankan ulang 0004 setelah 0003) agar policy
-- payroll_items_select_employee_paid_only pada 0004 tidak tertimpa oleh 0003.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Fungsi helper RLS: cek apakah payroll_run berstatus 'paid'
--    Memakai SECURITY DEFINER agar policy payroll_items tidak melakukan subquery
--    langsung ke payroll_runs yang diblokir oleh RLS payroll_runs.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_payroll_run_paid(p_run_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.payroll_runs pr
    WHERE pr.id = p_run_id
      AND pr.status = 'paid'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_payroll_run_paid(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.is_payroll_run_paid(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Policy payroll_items untuk employee:
--    Tanpa subquery langsung ke public.payroll_runs.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS payroll_items_select_employee_paid_only ON public.payroll_items;

CREATE POLICY payroll_items_select_employee_paid_only
  ON public.payroll_items
  FOR SELECT
  TO authenticated
  USING (
    company_id = public.get_my_company_id()
    AND employee_id IN (
      SELECT id
      FROM public.employees
      WHERE profile_id = auth.uid()
    )
    AND public.is_payroll_run_paid(payroll_run_id)
  );

-- -----------------------------------------------------------------------------
-- 3. RPC public.get_my_paid_payslips():
--    Mengembalikan daftar slip gaji pribadi karyawan yang sudah 'paid' beserta
--    metadata periode dan identitas perusahaan, tanpa mengekspos total_disbursed
--    maupun data karyawan lain.
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_my_paid_payslips();

CREATE OR REPLACE FUNCTION public.get_my_paid_payslips()
RETURNS TABLE (
  payroll_item_id       UUID,
  payroll_run_id        UUID,
  period_month          INT,
  period_year           INT,
  paid_at               TIMESTAMPTZ,
  ref_number            TEXT,
  base_salary           BIGINT,
  allowances            BIGINT,
  overtime_bonus        BIGINT,
  reimbursement_total   BIGINT,
  deductions            BIGINT,
  other_deductions      BIGINT,
  net_salary            BIGINT,
  snapshot_bank_name    TEXT,
  snapshot_bank_account TEXT,
  employee_code         TEXT,
  employee_name         TEXT,
  job_title             TEXT,
  company_name          TEXT,
  company_address       TEXT,
  company_logo_url      TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR public.get_my_role() IS DISTINCT FROM 'employee' THEN
    RAISE EXCEPTION 'Hanya akun karyawan (employee) yang dapat mengakses slip gaji pribadi.';
  END IF;

  RETURN QUERY
  SELECT
    pi.id::UUID                    AS payroll_item_id,
    pr.id::UUID                    AS payroll_run_id,
    pr.period_month::INT           AS period_month,
    pr.period_year::INT            AS period_year,
    pr.paid_at::TIMESTAMPTZ        AS paid_at,
    pi.ref_number::TEXT            AS ref_number,
    pi.base_salary::BIGINT         AS base_salary,
    pi.allowances::BIGINT          AS allowances,
    pi.overtime_bonus::BIGINT      AS overtime_bonus,
    pi.reimbursement_total::BIGINT AS reimbursement_total,
    pi.deductions::BIGINT          AS deductions,
    pi.other_deductions::BIGINT    AS other_deductions,
    pi.net_salary::BIGINT          AS net_salary,
    pi.snapshot_bank_name::TEXT    AS snapshot_bank_name,
    pi.snapshot_bank_account::TEXT AS snapshot_bank_account,
    e.employee_code::TEXT          AS employee_code,
    e.full_name::TEXT              AS employee_name,
    e.job_title::TEXT              AS job_title,
    c.name::TEXT                   AS company_name,
    c.address::TEXT                AS company_address,
    c.logo_url::TEXT               AS company_logo_url
  FROM public.employees e
  JOIN public.profiles p       ON p.id = e.profile_id
  JOIN public.companies c      ON c.id = e.company_id
  JOIN public.payroll_items pi ON pi.employee_id = e.id
  JOIN public.payroll_runs pr  ON pr.id = pi.payroll_run_id
  WHERE e.profile_id = v_uid
    AND p.id = v_uid
    AND p.role = 'employee'
    AND c.id = p.company_id
    AND c.status = 'active'
    AND pi.company_id = c.id
    AND pr.company_id = c.id
    AND pr.status = 'paid'
  ORDER BY pr.period_year DESC, pr.period_month DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_paid_payslips() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_my_paid_payslips() TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. Perluas get_my_company_status():
--    Tetap dapat dibaca saat tenant berstatus 'suspended'.
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_my_company_status();

CREATE OR REPLACE FUNCTION public.get_my_company_status()
RETURNS TABLE (
  company_id    UUID,
  name          TEXT,
  status        TEXT,
  plan          TEXT,
  max_employees INT,
  industry      TEXT,
  address       TEXT,
  logo_url      TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id::UUID           AS company_id,
    c.name::TEXT         AS name,
    c.status::TEXT       AS status,
    c.plan::TEXT         AS plan,
    c.max_employees::INT AS max_employees,
    c.industry::TEXT     AS industry,
    c.address::TEXT      AS address,
    c.logo_url::TEXT     AS logo_url
  FROM public.profiles p
  JOIN public.companies c ON c.id = p.company_id
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_company_status() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_my_company_status() TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Indeks FK & filter RLS untuk mencegah sequential scan pada query utama
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_employees_company_id
  ON public.employees (company_id);

CREATE INDEX IF NOT EXISTS idx_employees_profile_id
  ON public.employees (profile_id);

CREATE INDEX IF NOT EXISTS idx_payroll_runs_company_id
  ON public.payroll_runs (company_id);

CREATE INDEX IF NOT EXISTS idx_payroll_items_payroll_run_id
  ON public.payroll_items (payroll_run_id);

CREATE INDEX IF NOT EXISTS idx_payroll_items_employee_id
  ON public.payroll_items (employee_id);

CREATE INDEX IF NOT EXISTS idx_payroll_items_company_id
  ON public.payroll_items (company_id);

CREATE INDEX IF NOT EXISTS idx_reimbursements_company_employee_status
  ON public.reimbursements (company_id, employee_id, status);

CREATE INDEX IF NOT EXISTS idx_reimbursements_payroll_item_id
  ON public.reimbursements (payroll_item_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_company_created_at_desc
  ON public.audit_logs (company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_company_id
  ON public.profiles (company_id);

COMMIT;

/*
-- =============================================================================
-- VERIFIKASI (Query read-only — salin dan jalankan terpisah di SQL Editor)
-- =============================================================================

-- 1. Pastikan fungsi is_payroll_run_paid, get_my_paid_payslips, dan get_my_company_status ada
SELECT
  p.proname AS function_name,
  p.provolatile AS volatility,
  p.prosecdef AS is_security_definer,
  pg_get_function_result(p.oid) AS return_type,
  p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_payroll_run_paid', 'get_my_paid_payslips', 'get_my_company_status')
ORDER BY p.proname;

-- 2. Pastikan policy payroll_items_select_employee_paid_only memakai is_payroll_run_paid()
--    dan payroll_runs tetap tertutup bagi role employee (bila 0003_hardening.sql sudah aktif)
SELECT
  tablename,
  policyname,
  roles,
  cmd,
  qual AS using_expression
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('payroll_items', 'payroll_runs')
ORDER BY tablename, policyname;

-- 3. Pastikan seluruh indeks baru telah terbuat
SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('employees', 'payroll_runs', 'payroll_items', 'reimbursements', 'audit_logs', 'profiles')
ORDER BY tablename, indexname;
*/
