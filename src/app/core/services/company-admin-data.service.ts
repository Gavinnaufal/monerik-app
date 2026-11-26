import { inject, Injectable } from '@angular/core';
import {
  AdminDashboardKpi,
  AuditLog,
  CreateEmployeeAccountPayload,
  CreateEmployeeAccountResponse,
  Department,
  Employee,
  EmployeeStatus,
  EmploymentType,
  PayrollItem,
  PayrollRun,
  Reimbursement,
} from '../models/database.types';
import { SupabaseService } from './supabase';

export interface EmployeeWithDepartment extends Employee {
  departments?: { name: string } | null;
}

export interface PayrollItemWithEmployee extends PayrollItem {
  employees?: {
    employee_code: string;
    full_name: string;
    job_title: string;
    employment_type: EmploymentType;
    status: EmployeeStatus;
    departments?: { name: string } | null;
  } | null;
}

export interface ReimbursementWithEmployee extends Reimbursement {
  employees?: {
    full_name: string;
    employee_code: string;
    departments?: { name: string } | null;
  } | null;
}

export interface UpsertEmployeePayload {
  id?: string;
  company_id: string;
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
}

const EMPLOYEE_COLUMNS =
  'id, company_id, profile_id, department_id, employee_code, full_name, job_title, employment_type, base_salary, fixed_allowance, fixed_deduction, bank_name, bank_account_number, bank_account_holder, status, joined_at, created_at, departments(name)';
const PAYROLL_RUN_COLUMNS =
  'id, company_id, period_month, period_year, status, total_disbursed, paid_at, created_by, created_at';
const PAYROLL_ITEM_COLUMNS =
  'id, company_id, payroll_run_id, employee_id, base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary, ref_number, snapshot_bank_name, snapshot_bank_account, created_at';

@Injectable({
  providedIn: 'root',
})
export class CompanyAdminDataService {
  private readonly supabase = inject(SupabaseService);

  async getAdminDashboardKpi(month: number, year: number): Promise<AdminDashboardKpi> {
    const { data, error } = await this.supabase.client.rpc('get_admin_dashboard_kpi', {
      p_month: month,
      p_year: year,
    });

    if (error) throw new Error(error.message);
    return data as AdminDashboardKpi;
  }

  async getDepartments(companyId: string): Promise<Department[]> {
    const { data, error } = await this.supabase.client
      .from('departments')
      .select('id, company_id, name, created_at')
      .eq('company_id', companyId)
      .order('name', { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as Department[];
  }

  async createDepartment(companyId: string, name: string): Promise<Department> {
    const { data, error } = await this.supabase.client
      .from('departments')
      .insert({ company_id: companyId, name: name.trim() })
      .select('id, company_id, name, created_at')
      .single<Department>();

    if (error) throw new Error(error.message);
    return data;
  }

  async deleteDepartment(departmentId: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('departments')
      .delete()
      .eq('id', departmentId);

    if (error) throw new Error(error.message);
  }

  async updateCompanyProfile(payload: {
    name: string;
    industry: string;
    address?: string | null;
    logo_url?: string | null;
  }): Promise<void> {
    const { error } = await this.supabase.client.rpc('update_company_profile', {
      p_name: payload.name.trim(),
      p_industry: payload.industry.trim(),
      p_address: payload.address?.trim() || null,
      p_logo_url: payload.logo_url?.trim() || null,
    });

    if (error) throw new Error(error.message);
  }

  async getEmployees(companyId: string): Promise<EmployeeWithDepartment[]> {
    const { data, error } = await this.supabase.client
      .from('employees')
      .select(EMPLOYEE_COLUMNS)
      .eq('company_id', companyId)
      .order('full_name', { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as EmployeeWithDepartment[];
  }

  async upsertEmployee(payload: UpsertEmployeePayload): Promise<EmployeeWithDepartment> {
    const rowData = {
      department_id: payload.department_id,
      employee_code: payload.employee_code.trim(),
      full_name: payload.full_name.trim(),
      job_title: payload.job_title.trim(),
      employment_type: payload.employment_type,
      base_salary: payload.base_salary,
      fixed_allowance: payload.fixed_allowance,
      fixed_deduction: payload.fixed_deduction,
      bank_name: payload.bank_name.trim(),
      bank_account_number: payload.bank_account_number.trim(),
      bank_account_holder: payload.bank_account_holder.trim(),
      status: payload.status,
      joined_at: payload.joined_at,
    };

    const query = payload.id
      ? this.supabase.client.from('employees').update(rowData).eq('id', payload.id)
      : this.supabase.client.from('employees').insert({
          company_id: payload.company_id,
          ...rowData,
        });

    const { data, error } = await query.select(EMPLOYEE_COLUMNS).single();

    if (error) throw new Error(error.message);
    return data as unknown as EmployeeWithDepartment;
  }

  async createEmployeeAccount(
    payload: CreateEmployeeAccountPayload,
  ): Promise<CreateEmployeeAccountResponse> {
    const { data, error } = await this.supabase.client.functions.invoke<
      CreateEmployeeAccountResponse & { error?: string }
    >('create-employee-account', {
      body: {
        employee_id: payload.employee_id,
        email: payload.email.trim(),
        password: payload.password,
      },
    });

    if (error) {
      const serverMsg = await this.extractFunctionErrorMessage(error);
      throw new Error(serverMsg);
    }

    if (!data || data.error || !data.profile_id) {
      throw new Error(data?.error || 'Gagal membuat akun login karyawan.');
    }

    return data;
  }

  async deleteEmployee(employeeId: string): Promise<void> {
    const { error } = await this.supabase.client.from('employees').delete().eq('id', employeeId);
    if (error) throw new Error(error.message);
  }

  async getPayrollRuns(companyId: string): Promise<PayrollRun[]> {
    const { data, error } = await this.supabase.client
      .from('payroll_runs')
      .select(PAYROLL_RUN_COLUMNS)
      .eq('company_id', companyId)
      .order('period_year', { ascending: false })
      .order('period_month', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as PayrollRun[];
  }

  async getPayrollItems(runId: string): Promise<PayrollItemWithEmployee[]> {
    const { data, error } = await this.supabase.client
      .from('payroll_items')
      .select(
        `${PAYROLL_ITEM_COLUMNS}, employees(employee_code, full_name, job_title, employment_type, status, departments(name))`,
      )
      .eq('payroll_run_id', runId)
      .order('ref_number', { ascending: true, nullsFirst: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as PayrollItemWithEmployee[];
  }

  async generatePayrollRun(month: number, year: number): Promise<string | null> {
    const { data, error } = await this.supabase.client.rpc('generate_payroll_run', {
      p_month: month,
      p_year: year,
    });

    if (error) throw new Error(error.message);
    return typeof data === 'string' ? data : null;
  }

  async updatePayrollItemAdjustment(
    itemId: string,
    overtimeBonus: number,
    otherDeductions: number,
  ): Promise<void> {
    const { error } = await this.supabase.client.rpc('update_payroll_item_adjustment', {
      p_item_id: itemId,
      p_overtime_bonus: overtimeBonus,
      p_other_deductions: otherDeductions,
    });

    if (error) throw new Error(error.message);
  }

  async markPayrollPaid(runId: string): Promise<void> {
    const { error } = await this.supabase.client.rpc('mark_payroll_paid', {
      p_run_id: runId,
    });

    if (error) throw new Error(error.message);
  }

  async getReimbursements(companyId: string): Promise<ReimbursementWithEmployee[]> {
    const { data, error } = await this.supabase.client
      .from('reimbursements')
      .select(
        'id, company_id, employee_id, title, category, amount, receipt_url, status, reviewed_by, payroll_item_id, created_at, employees(full_name, employee_code, departments(name))',
      )
      .eq('company_id', companyId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as ReimbursementWithEmployee[];
  }

  async getReceiptSignedUrl(receiptUrlOrPath: string): Promise<string | null> {
    if (!receiptUrlOrPath) return null;
    if (receiptUrlOrPath.startsWith('http://') || receiptUrlOrPath.startsWith('https://')) {
      return receiptUrlOrPath;
    }
    const { data, error } = await this.supabase.client.storage
      .from('receipts')
      .createSignedUrl(receiptUrlOrPath, 900);

    if (error) throw new Error(error.message);
    return data?.signedUrl ?? null;
  }

  async approveReimbursement(reimbursementId: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('reimbursements')
      .update({ status: 'approved' })
      .eq('id', reimbursementId);

    if (error) throw new Error(error.message);
  }

  async rejectReimbursement(reimbursementId: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('reimbursements')
      .update({ status: 'rejected' })
      .eq('id', reimbursementId);

    if (error) throw new Error(error.message);
  }

  async getAuditLogs(companyId: string): Promise<AuditLog[]> {
    const { data, error } = await this.supabase.client
      .from('audit_logs')
      .select('id, company_id, actor_id, action, table_name, record_id, old_data, new_data, created_at')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) throw new Error(error.message);
    return (data ?? []) as AuditLog[];
  }

  private async extractFunctionErrorMessage(err: unknown): Promise<string> {
    if (err && typeof err === 'object') {
      const maybeContext = (err as { context?: unknown }).context;
      if (maybeContext && typeof (maybeContext as Response).json === 'function') {
        try {
          const parsed = (await (maybeContext as Response).clone().json()) as { error?: string };
          if (parsed?.error) {
            return parsed.error;
          }
        } catch {
          // Ignore non-JSON body
        }
      }
      if ('message' in err && typeof (err as { message: unknown }).message === 'string') {
        return (err as { message: string }).message;
      }
    }
    return 'Gagal memanggil Edge Function create-employee-account.';
  }
}
