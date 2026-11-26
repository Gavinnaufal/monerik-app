-- JALANKAN SETELAH frontend memakai RPC baru (Prompt B selesai & ter-deploy)
-- =============================================================================
-- 0003_hardening.sql
-- Pengetatan RLS untuk payroll_runs, payroll_items, reimbursements, audit_logs,
-- dan isolasi tenant berstatus 'suspended'.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. payroll_runs & payroll_items: HANYA SELECT (semua tulis lewat RPC)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('payroll_runs', 'payroll_items')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

CREATE POLICY payroll_runs_select_company_admin
  ON public.payroll_runs
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'company_admin'
    AND company_id = public.get_my_company_id()
  );

CREATE POLICY payroll_items_select_company_admin
  ON public.payroll_items
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'company_admin'
    AND company_id = public.get_my_company_id()
  );

CREATE POLICY payroll_items_select_employee_paid_only
  ON public.payroll_items
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'employee'
    AND company_id = public.get_my_company_id()
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      WHERE e.id = payroll_items.employee_id
        AND e.company_id = public.get_my_company_id()
        AND e.profile_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1
      FROM public.payroll_runs pr
      WHERE pr.id = payroll_items.payroll_run_id
        AND pr.status = 'paid'
    )
  );

-- -----------------------------------------------------------------------------
-- 2. reimbursements: RLS ketat + trigger proteksi kolom sebelum UPDATE
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reimbursements'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

CREATE POLICY reimbursements_select_company_admin
  ON public.reimbursements
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'company_admin'
    AND company_id = public.get_my_company_id()
  );

CREATE POLICY reimbursements_select_employee_own
  ON public.reimbursements
  FOR SELECT
  TO authenticated
  USING (
    public.get_my_role() = 'employee'
    AND company_id = public.get_my_company_id()
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      WHERE e.id = reimbursements.employee_id
        AND e.company_id = public.get_my_company_id()
        AND e.profile_id = auth.uid()
    )
  );

CREATE POLICY reimbursements_insert_employee_own
  ON public.reimbursements
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'employee'
    AND company_id = public.get_my_company_id()
    AND status = 'pending'
    AND payroll_item_id IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      WHERE e.id = reimbursements.employee_id
        AND e.company_id = public.get_my_company_id()
        AND e.profile_id = auth.uid()
    )
  );

CREATE POLICY reimbursements_update_company_admin_review
  ON public.reimbursements
  FOR UPDATE
  TO authenticated
  USING (
    public.get_my_role() = 'company_admin'
    AND company_id = public.get_my_company_id()
    AND status = 'pending'
  )
  WITH CHECK (
    public.get_my_role() = 'company_admin'
    AND company_id = public.get_my_company_id()
    AND status IN ('approved', 'rejected')
  );

CREATE OR REPLACE FUNCTION public.guard_reimbursement_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.amount IS DISTINCT FROM OLD.amount THEN
    RAISE EXCEPTION 'Nominal klaim reimbursement tidak boleh diubah setelah diajukan.';
  END IF;

  IF NEW.employee_id IS DISTINCT FROM OLD.employee_id THEN
    RAISE EXCEPTION 'Pengaju (employee_id) reimbursement tidak boleh diubah.';
  END IF;

  IF NEW.receipt_url IS DISTINCT FROM OLD.receipt_url THEN
    RAISE EXCEPTION 'Lampiran struk (receipt_url) reimbursement tidak boleh diubah.';
  END IF;

  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'Perusahaan (company_id) reimbursement tidak boleh diubah.';
  END IF;

  IF NEW.title IS DISTINCT FROM OLD.title THEN
    RAISE EXCEPTION 'Judul klaim (title) reimbursement tidak boleh diubah.';
  END IF;

  IF NEW.category IS DISTINCT FROM OLD.category THEN
    RAISE EXCEPTION 'Kategori klaim (category) reimbursement tidak boleh diubah.';
  END IF;

  IF OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    NEW.reviewed_by := auth.uid();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_reimbursement_immutable_fields ON public.reimbursements;
CREATE TRIGGER trg_guard_reimbursement_immutable_fields
  BEFORE UPDATE ON public.reimbursements
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_reimbursement_immutable_fields();

-- -----------------------------------------------------------------------------
-- 3. Tenant suspended: get_my_company_id() mengembalikan NULL jika suspended
--    Catatan: halaman /account-suspended membaca status via public.get_my_company_status()
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_company_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.company_id
  FROM public.profiles p
  JOIN public.companies c ON c.id = p.company_id
  WHERE p.id = auth.uid()
    AND c.status = 'active'
  LIMIT 1;
$$;

-- -----------------------------------------------------------------------------
-- 4. companies hanya mengizinkan SELECT (mutasi profil/plan/status lewat RPC)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'companies'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

CREATE POLICY companies_select_own_or_superadmin
  ON public.companies
  FOR SELECT
  TO authenticated
  USING (
    id = public.get_my_company_id()
    OR public.get_my_role() = 'superadmin'
  );

-- -----------------------------------------------------------------------------
-- 5. audit_logs hanya memiliki policy SELECT & RLS aktif di seluruh 8 tabel
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'audit_logs'
      AND cmd <> 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'audit_logs'
      AND cmd = 'SELECT'
  ) THEN
    EXECUTE '
      CREATE POLICY audit_logs_select_company_admin
      ON public.audit_logs
      FOR SELECT
      TO authenticated
      USING (
        public.get_my_role() = ''company_admin''
        AND company_id = public.get_my_company_id()
      )';
  END IF;
END $$;

ALTER TABLE public.companies      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reimbursements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs     ENABLE ROW LEVEL SECURITY;

COMMIT;
