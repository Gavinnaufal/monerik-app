/**
 * PostgreSQL / Supabase Schema Definitions synced with `0002_additive.sql`.
 * Exact table & column names:
 * companies, profiles, departments, employees, payroll_runs, payroll_items, reimbursements, audit_logs.
 */

export type UserRole = 'superadmin' | 'company_admin' | 'employee';
export type CompanyStatus = 'active' | 'suspended';
export type PlanTier = 'starter' | 'pro' | 'enterprise';
export type EmployeeStatus = 'active' | 'inactive';
export type EmploymentType = 'permanent' | 'contract' | 'intern';
export type PayrollRunStatus = 'draft' | 'paid';
export type ReimbursementStatus = 'pending' | 'approved' | 'rejected' | 'paid';

export interface Company {
  id: string;
  name: string;
  industry: string | null;
  address: string | null;
  logo_url: string | null;
  plan: PlanTier;
  status: CompanyStatus;
  max_employees: number;
  created_at: string;
}

export interface Profile {
  id: string;
  company_id: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Department {
  id: string;
  company_id: string;
  name: string;
  created_at: string;
}

export interface Employee {
  id: string;
  company_id: string;
  profile_id: string | null;
  department_id: string | null;
  employee_code: string;
  full_name: string;
  job_title: string;
  employment_type: EmploymentType;
  base_salary: number;
  fixed_allowance: number;
  fixed_deduction: number;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  status: EmployeeStatus;
  joined_at: string | null;
  created_at: string;
}

export interface PayrollRun {
  id: string;
  company_id: string;
  period_month: number;
  period_year: number;
  status: PayrollRunStatus;
  total_disbursed: number;
  paid_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PayrollItem {
  id: string;
  company_id: string;
  payroll_run_id: string;
  employee_id: string;
  base_salary: number;
  allowances: number;
  overtime_bonus: number;
  reimbursement_total: number;
  deductions: number;
  other_deductions: number;
  net_salary: number;
  ref_number: string | null;
  snapshot_bank_name: string;
  snapshot_bank_account: string;
  created_at: string;
}

export interface Reimbursement {
  id: string;
  company_id: string;
  employee_id: string;
  title: string;
  category: string;
  amount: number;
  receipt_url: string;
  status: ReimbursementStatus;
  reviewed_by: string | null;
  payroll_item_id: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  company_id: string;
  actor_id: string;
  action: string;
  table_name: string;
  record_id: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export interface MyCompanyStatus {
  company_id: string;
  name: string;
  status: CompanyStatus;
  plan: PlanTier;
  max_employees?: number;
  industry?: string | null;
  address?: string | null;
  logo_url?: string | null;
}

export interface PaidPayslipRpcRow {
  payroll_item_id: string;
  payroll_run_id: string;
  period_month: number;
  period_year: number;
  paid_at: string | null;
  ref_number: string | null;
  base_salary: number;
  allowances: number;
  overtime_bonus: number;
  reimbursement_total: number;
  deductions: number;
  other_deductions: number;
  net_salary: number;
  snapshot_bank_name: string;
  snapshot_bank_account: string;
  employee_code: string;
  employee_name: string;
  job_title: string;
  company_name: string;
  company_address: string | null;
  company_logo_url: string | null;
}

export interface AdminDashboardTrendPoint {
  month: number;
  year: number;
  total: number;
}

export interface AdminDashboardDeptCost {
  department: string;
  employee_count: number;
  total: number;
}

export interface AdminDashboardKpi {
  current_total: number;
  previous_total: number;
  pending_claims: number;
  employee_count: number;
  quota: number;
  plan: PlanTier;
  trend_6m: AdminDashboardTrendPoint[];
  dept_cost: AdminDashboardDeptCost[];
}

export interface TenantOverviewRow {
  id: string;
  name: string;
  industry: string | null;
  plan: PlanTier;
  status: CompanyStatus;
  max_employees: number;
  employee_count: number;
  created_at: string;
}

export interface GlobalSaasMetrics {
  total_companies: number;
  active_companies: number;
  suspended_companies: number;
  total_employees: number;
  plan_counts: Record<PlanTier, number>;
  signups_6m: { month: number; year: number; count: number }[];
  recent_companies: {
    id: string;
    name: string;
    created_at: string;
    plan: PlanTier;
    employee_count: number;
  }[];
  largest_companies: {
    id: string;
    name: string;
    plan: PlanTier;
    employee_count: number;
  }[];
}

export interface RegisterCompanyArgs {
  p_company_name: string;
  p_industry: string;
  p_full_name: string;
  p_address?: string | null;
}

export interface PendingCompanyMetadata {
  company_name: string;
  industry: string;
  full_name: string;
  address?: string | null;
}

export interface CreateEmployeeAccountPayload {
  employee_id: string;
  email: string;
  password: string;
}

export interface CreateEmployeeAccountResponse {
  user_id: string;
  profile_id: string;
  email: string;
}
