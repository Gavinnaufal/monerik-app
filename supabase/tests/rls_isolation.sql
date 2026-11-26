-- =============================================================================
-- supabase/tests/rls_isolation.sql
-- Skrip uji manual RLS & isolasi multi-tenant di Supabase SQL Editor.
-- Jalankan per blok atau keseluruhan setelah 0002_additive.sql & 0003_hardening.sql.
-- Setiap blok dibungkus BEGIN; ... ROLLBACK; sehingga tidak mengubah data asli.
--
-- Ganti seluruh placeholder berikut dengan UUID nyata dari database Anda:
--   <UUID_ADMIN_A>    : auth.users.id milik company_admin Perusahaan A (Starter)
--   <UUID_EMP_A>      : auth.users.id milik employee Perusahaan A
--   <UUID_ADMIN_B>    : auth.users.id milik company_admin Perusahaan B
--   <UUID_COMPANY_A>  : companies.id Perusahaan A (Starter)
--   <UUID_COMPANY_B>  : companies.id Perusahaan B
--   <UUID_SUPERADMIN> : auth.users.id milik superadmin
-- =============================================================================

-- -----------------------------------------------------------------------------
-- TEST 1: admin A SELECT employees company B -> 0 baris
-- EXPECT: mengembalikan 0 baris
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  SELECT count(*) AS test1_cross_tenant_employees_count
  FROM public.employees
  WHERE company_id = '<UUID_COMPANY_B>';
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 2: employee A SELECT payroll_items karyawan lain -> 0 baris;
--         slip run 'draft' miliknya -> 0 baris
-- EXPECT: kedua query mengembalikan 0 baris
-- -----------------------------------------------------------------------------
BEGIN;
  -- Siapkan 1 payroll_run 'draft' sementara untuk Company A agar kasus draft teruji deterministik
  INSERT INTO public.payroll_runs (id, company_id, period_month, period_year, status, total_disbursed)
  VALUES ('11111111-1111-1111-1111-111111111111', '<UUID_COMPANY_A>', 12, 2099, 'draft', 5000000);

  INSERT INTO public.payroll_items (
    id, company_id, payroll_run_id, employee_id,
    base_salary, allowances, reimbursement_total, deductions, net_salary,
    snapshot_bank_name, snapshot_bank_account
  )
  SELECT
    '22222222-2222-2222-2222-222222222222',
    '<UUID_COMPANY_A>',
    '11111111-1111-1111-1111-111111111111',
    e.id,
    5000000, 0, 0, 0, 5000000,
    e.bank_name, e.bank_account_number
  FROM public.employees e
  WHERE e.profile_id = '<UUID_EMP_A>'
  LIMIT 1;

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_EMP_A>', 'role', 'authenticated')::text,
    true
  );

  -- 2a: payroll_items milik karyawan lain (bukan profile_id EMP_A) -> EXPECT: 0 baris
  SELECT count(*) AS test2a_other_employee_payslips
  FROM public.payroll_items pi
  JOIN public.employees e ON e.id = pi.employee_id
  WHERE e.profile_id IS DISTINCT FROM '<UUID_EMP_A>';

  -- 2b: payroll_items milik EMP_A pada run berstatus 'draft' -> EXPECT: 0 baris
  SELECT count(*) AS test2b_own_draft_payslips
  FROM public.payroll_items pi
  WHERE pi.payroll_run_id = '11111111-1111-1111-1111-111111111111';
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 3: admin A UPDATE payroll_items / payroll_runs / DELETE payroll_runs
-- EXPECT: error atau 0 baris terdampak (setelah 0003_hardening.sql)
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  WITH u1 AS (
    UPDATE public.payroll_items SET net_salary = 999999999 WHERE company_id = '<UUID_COMPANY_A>' RETURNING 1
  ),
  u2 AS (
    UPDATE public.payroll_runs SET status = 'draft' WHERE company_id = '<UUID_COMPANY_A>' RETURNING 1
  ),
  d1 AS (
    DELETE FROM public.payroll_runs WHERE company_id = '<UUID_COMPANY_A>' RETURNING 1
  )
  SELECT
    (SELECT count(*) FROM u1) AS updated_items,
    (SELECT count(*) FROM u2) AS updated_runs,
    (SELECT count(*) FROM d1) AS deleted_runs;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 4: admin A UPDATE/DELETE audit_logs -> ditolak (0 baris / error)
-- EXPECT: updated_logs = 0 dan deleted_logs = 0 (atau error RLS)
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  WITH u AS (
    UPDATE public.audit_logs SET action = 'TAMPERED' WHERE company_id = '<UUID_COMPANY_A>' RETURNING 1
  ),
  d AS (
    DELETE FROM public.audit_logs WHERE company_id = '<UUID_COMPANY_A>' RETURNING 1
  )
  SELECT
    (SELECT count(*) FROM u) AS updated_logs,
    (SELECT count(*) FROM d) AS deleted_logs;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 5: admin A UPDATE companies SET plan='enterprise' -> 0 baris (atau plan tetap)
-- EXPECT: updated_companies = 0 (atau ditolak RLS)
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  WITH u AS (
    UPDATE public.companies
    SET plan = 'enterprise', max_employees = 2147483647
    WHERE id = '<UUID_COMPANY_A>'
    RETURNING 1
  )
  SELECT count(*) AS test5_admin_update_plan_rows FROM u;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 6: admin A panggil set_tenant_status -> exception
-- EXPECT: RAISE EXCEPTION 'Hanya superadmin yang dapat mengubah status tenant.'
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  SELECT public.set_tenant_status('<UUID_COMPANY_B>', 'suspended');
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 7: superadmin SELECT employees/payroll_items -> 0 baris;
--         get_global_saas_metrics() -> berhasil
-- EXPECT: emp_rows = 0, payroll_item_rows = 0, dan JSONB metrik global kembali
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_SUPERADMIN>', 'role', 'authenticated')::text,
    true
  );

  SELECT
    (SELECT count(*) FROM public.employees) AS test7_superadmin_employees_rows,
    (SELECT count(*) FROM public.payroll_items) AS test7_superadmin_payroll_items_rows;

  SELECT public.get_global_saas_metrics() AS test7_global_metrics;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 8: admin A INSERT karyawan ke-16 pada Starter -> exception kuota
-- EXPECT: RAISE EXCEPTION 'Kuota karyawan paket tercapai. Upgrade paket untuk menambah karyawan.'
-- -----------------------------------------------------------------------------
BEGIN;
  -- Pastikan Company A berstatus active & starter (maks 15) lalu isi hingga 15 karyawan aktif
  UPDATE public.companies
  SET plan = 'starter', max_employees = 15, status = 'active'
  WHERE id = '<UUID_COMPANY_A>';

  INSERT INTO public.employees (
    company_id, employee_code, full_name, job_title,
    base_salary, bank_name, bank_account_number, bank_account_holder, status
  )
  SELECT
    '<UUID_COMPANY_A>',
    'TEST-Q-' || gs,
    'Dummy Quota ' || gs,
    'Staff',
    5000000,
    'BCA',
    '1000000' || gs,
    'Dummy Quota ' || gs,
    'active'
  FROM generate_series(
    1,
    GREATEST(0, 15 - (SELECT count(*)::INT FROM public.employees WHERE company_id = '<UUID_COMPANY_A>' AND status = 'active'))
  ) AS gs;

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  -- Karyawan aktif ke-16 -> EXPECT: EXCEPTION kuota tercapai
  INSERT INTO public.employees (
    company_id, employee_code, full_name, job_title,
    base_salary, bank_name, bank_account_number, bank_account_holder, status
  )
  VALUES (
    '<UUID_COMPANY_A>', 'TEST-Q-16', 'Karyawan Ke-16', 'Engineer',
    6000000, 'BCA', '9999990016', 'Karyawan Ke-16', 'active'
  );
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 9: reimbursement 'approved' tidak bisa diubah amount-nya; tidak bisa di-DELETE
-- EXPECT: 9a gagal/0 baris (tidak boleh update approved/amount); 9b deleted_rows = 0
-- -----------------------------------------------------------------------------
BEGIN;
  INSERT INTO public.reimbursements (
    id, company_id, employee_id, title, category, amount, receipt_url, status
  )
  SELECT
    '33333333-3333-3333-3333-333333333333',
    '<UUID_COMPANY_A>',
    e.id,
    'Uji Reimbursement Approved',
    'Transport Klien',
    250000,
    '<UUID_COMPANY_A>/test-struk.jpg',
    'approved'
  FROM public.employees e
  WHERE e.company_id = '<UUID_COMPANY_A>'
  LIMIT 1;

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  -- 9a: UPDATE amount pada klaim 'approved' -> EXPECT: 0 baris (RLS USING status='pending') atau exception trigger
  WITH u AS (
    UPDATE public.reimbursements
    SET amount = 9999999
    WHERE id = '33333333-3333-3333-3333-333333333333'
    RETURNING 1
  ),
  -- 9b: DELETE reimbursement -> EXPECT: 0 baris (tidak ada policy DELETE)
  d AS (
    DELETE FROM public.reimbursements
    WHERE id = '33333333-3333-3333-3333-333333333333'
    RETURNING 1
  )
  SELECT
    (SELECT count(*) FROM u) AS test9a_updated_amount_rows,
    (SELECT count(*) FROM d) AS test9b_deleted_reimbursement_rows;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 10: admin tenant suspended: SELECT employees -> 0 baris (setelah 0003)
-- EXPECT: test10_suspended_employees_count = 0, namun get_my_company_status() tetap mengembalikan status 'suspended'
-- -----------------------------------------------------------------------------
BEGIN;
  UPDATE public.companies
  SET status = 'suspended'
  WHERE id = '<UUID_COMPANY_A>';

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  SELECT count(*) AS test10_suspended_employees_count
  FROM public.employees
  WHERE company_id = '<UUID_COMPANY_A>';

  SELECT * FROM public.get_my_company_status();
ROLLBACK;
