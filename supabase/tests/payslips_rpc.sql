-- =============================================================================
-- supabase/tests/payslips_rpc.sql
-- Skrip uji manual RPC get_my_paid_payslips(), policy payroll_items_select_employee_paid_only,
-- dan isolasi tabel payroll_runs di Supabase SQL Editor.
-- Jalankan per blok (atau keseluruhan) setelah 0003_hardening.sql & 0004_fix_payslips_perf.sql.
-- Setiap blok dibungkus BEGIN; ... ROLLBACK; sehingga tidak mengubah data asli.
--
-- Ganti seluruh placeholder berikut dengan UUID nyata dari database Anda:
--   <UUID_COMPANY_A> : companies.id Perusahaan A
--   <UUID_ADMIN_A>   : auth.users.id / profiles.id milik company_admin Perusahaan A
--   <UUID_EMP_A>     : auth.users.id / profiles.id milik employee Perusahaan A
--   <UUID_EMP_B>     : auth.users.id / profiles.id milik employee Perusahaan B (tenant lain)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- TEST 1: employee A memanggil get_my_paid_payslips()
-- EXPECT:
--   1a) Hanya slip milik employee A dari run 'paid' (paid_own_count = 1)
--   1b) Run 'draft' tidak muncul (draft_own_count = 0)
--   1c) Slip milik rekan sekantor di run 'paid' yang sama tidak muncul (other_emp_count = 0)
--   1d) Query langsung ke public.payroll_items juga hanya mengembalikan slip 'paid' milik sendiri
-- -----------------------------------------------------------------------------
BEGIN;
  UPDATE public.companies
  SET status = 'active'
  WHERE id = '<UUID_COMPANY_A>';

  -- Rekan karyawan sintetis di Company A (status 'inactive' agar tidak terpengaruh kuota Starter)
  INSERT INTO public.employees (
    id, company_id, profile_id, employee_code, full_name, job_title,
    base_salary, bank_name, bank_account_number, bank_account_holder, status
  )
  VALUES (
    'aaaa1111-1111-1111-1111-111111111111',
    '<UUID_COMPANY_A>',
    NULL,
    'TEST-A2-2099',
    'Rekan Uji Company A',
    'Staff',
    7000000,
    'BCA',
    '8888000022',
    'Rekan Uji Company A',
    'inactive'
  );

  -- Siklus gaji 'paid' (2099-11) dan 'draft' (2099-12)
  INSERT INTO public.payroll_runs (id, company_id, period_month, period_year, status, total_disbursed, paid_at)
  VALUES
    ('bbbb1111-1111-1111-1111-111111111111', '<UUID_COMPANY_A>', 11, 2099, 'paid', 15000000, now()),
    ('bbbb2222-2222-2222-2222-222222222222', '<UUID_COMPANY_A>', 12, 2099, 'draft', 9000000, NULL);

  -- Item milik employee A pada run 'paid'
  INSERT INTO public.payroll_items (
    id, company_id, payroll_run_id, employee_id,
    base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary,
    ref_number, snapshot_bank_name, snapshot_bank_account
  )
  SELECT
    'cccc1111-1111-1111-1111-111111111111',
    '<UUID_COMPANY_A>',
    'bbbb1111-1111-1111-1111-111111111111',
    e.id,
    8000000, 0, 0, 0, 0, 0, 8000000,
    'MNR-209911-T001',
    e.bank_name,
    e.bank_account_number
  FROM public.employees e
  WHERE e.profile_id = '<UUID_EMP_A>'
    AND e.company_id = '<UUID_COMPANY_A>'
  LIMIT 1;

  -- Item milik rekan A2 pada run 'paid' yang sama
  INSERT INTO public.payroll_items (
    id, company_id, payroll_run_id, employee_id,
    base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary,
    ref_number, snapshot_bank_name, snapshot_bank_account
  )
  VALUES (
    'cccc2222-2222-2222-2222-222222222222',
    '<UUID_COMPANY_A>',
    'bbbb1111-1111-1111-1111-111111111111',
    'aaaa1111-1111-1111-1111-111111111111',
    7000000, 0, 0, 0, 0, 0, 7000000,
    'MNR-209911-T002',
    'BCA',
    '8888000022'
  );

  -- Item milik employee A pada run 'draft'
  INSERT INTO public.payroll_items (
    id, company_id, payroll_run_id, employee_id,
    base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary,
    ref_number, snapshot_bank_name, snapshot_bank_account
  )
  SELECT
    'cccc3333-3333-3333-3333-333333333333',
    '<UUID_COMPANY_A>',
    'bbbb2222-2222-2222-2222-222222222222',
    e.id,
    9000000, 0, 0, 0, 0, 0, 9000000,
    'MNR-209912-T001',
    e.bank_name,
    e.bank_account_number
  FROM public.employees e
  WHERE e.profile_id = '<UUID_EMP_A>'
    AND e.company_id = '<UUID_COMPANY_A>'
  LIMIT 1;

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_EMP_A>', 'role', 'authenticated')::text,
    true
  );

  -- EXPECT: paid_own_count = 1, draft_own_count = 0, other_emp_count = 0
  SELECT
    count(*) FILTER (WHERE payroll_run_id = 'bbbb1111-1111-1111-1111-111111111111' AND ref_number = 'MNR-209911-T001') AS paid_own_count,
    count(*) FILTER (WHERE payroll_run_id = 'bbbb2222-2222-2222-2222-222222222222') AS draft_own_count,
    count(*) FILTER (WHERE ref_number = 'MNR-209911-T002') AS other_emp_count
  FROM public.get_my_paid_payslips();

  -- EXPECT: policy_paid_own_count = 1, policy_draft_own_count = 0, policy_other_emp_count = 0
  SELECT
    count(*) FILTER (WHERE id = 'cccc1111-1111-1111-1111-111111111111') AS policy_paid_own_count,
    count(*) FILTER (WHERE id = 'cccc3333-3333-3333-3333-333333333333') AS policy_draft_own_count,
    count(*) FILTER (WHERE id = 'cccc2222-2222-2222-2222-222222222222') AS policy_other_emp_count
  FROM public.payroll_items;
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 2: employee tenant lain (<UUID_EMP_B>) memanggil get_my_paid_payslips()
-- EXPECT: 0 baris milik Company A (isolasi lintas-tenant terjaga)
-- -----------------------------------------------------------------------------
BEGIN;
  UPDATE public.companies
  SET status = 'active'
  WHERE id = '<UUID_COMPANY_A>';

  INSERT INTO public.payroll_runs (id, company_id, period_month, period_year, status, total_disbursed, paid_at)
  VALUES ('bbbb3333-3333-3333-3333-333333333333', '<UUID_COMPANY_A>', 10, 2099, 'paid', 8000000, now());

  INSERT INTO public.payroll_items (
    id, company_id, payroll_run_id, employee_id,
    base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary,
    ref_number, snapshot_bank_name, snapshot_bank_account
  )
  SELECT
    'cccc4444-4444-4444-4444-444444444444',
    '<UUID_COMPANY_A>',
    'bbbb3333-3333-3333-3333-333333333333',
    e.id,
    8000000, 0, 0, 0, 0, 0, 8000000,
    'MNR-209910-T001',
    e.bank_name,
    e.bank_account_number
  FROM public.employees e
  WHERE e.profile_id = '<UUID_EMP_A>'
    AND e.company_id = '<UUID_COMPANY_A>'
  LIMIT 1;

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_EMP_B>', 'role', 'authenticated')::text,
    true
  );

  -- EXPECT: cross_tenant_paid_slips = 0 baris
  SELECT count(*) AS cross_tenant_paid_slips
  FROM public.get_my_paid_payslips()
  WHERE payroll_run_id = 'bbbb3333-3333-3333-3333-333333333333';
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 3: company_admin memanggil get_my_paid_payslips()
-- EXPECT: RAISE EXCEPTION 'Hanya akun karyawan (employee) yang dapat mengakses slip gaji pribadi.'
-- -----------------------------------------------------------------------------
BEGIN;
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_ADMIN_A>', 'role', 'authenticated')::text,
    true
  );

  SELECT * FROM public.get_my_paid_payslips();
ROLLBACK;

-- -----------------------------------------------------------------------------
-- TEST 4: employee A SELECT langsung ke public.payroll_runs
-- EXPECT: 0 baris (setelah 0003_hardening.sql; total_disbursed tidak terekspos ke employee)
-- -----------------------------------------------------------------------------
BEGIN;
  UPDATE public.companies
  SET status = 'active'
  WHERE id = '<UUID_COMPANY_A>';

  INSERT INTO public.payroll_runs (id, company_id, period_month, period_year, status, total_disbursed, paid_at)
  VALUES ('bbbb4444-4444-4444-4444-444444444444', '<UUID_COMPANY_A>', 9, 2099, 'paid', 8000000, now());

  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<UUID_EMP_A>', 'role', 'authenticated')::text,
    true
  );

  -- EXPECT: employee_payroll_runs_count = 0 baris
  SELECT count(*) AS employee_payroll_runs_count
  FROM public.payroll_runs;
ROLLBACK;
