import { inject, Injectable } from '@angular/core';
import { Employee, PayrollItem, PayrollRun, Reimbursement } from '../models/database.types';
import { SupabaseService } from './supabase';

export interface EmployeeProfileWithDepartment extends Employee {
  departments?: { name: string } | null;
}

export interface EmployeePayslipRow extends PayrollItem {
  payroll_runs?: Pick<
    PayrollRun,
    'id' | 'period_month' | 'period_year' | 'status' | 'total_disbursed' | 'paid_at'
  > | null;
}

@Injectable({
  providedIn: 'root',
})
export class EmployeePortalDataService {
  private readonly supabase = inject(SupabaseService);

  async getOwnEmployeeProfile(profileId: string): Promise<EmployeeProfileWithDepartment | null> {
    const { data, error } = await this.supabase.client
      .from('employees')
      .select(
        'id, company_id, profile_id, department_id, employee_code, full_name, job_title, employment_type, base_salary, fixed_allowance, fixed_deduction, bank_name, bank_account_number, bank_account_holder, status, joined_at, created_at, departments(name)',
      )
      .eq('profile_id', profileId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return (data as unknown as EmployeeProfileWithDepartment | null) ?? null;
  }

  async getOwnPaidPayslips(employeeId: string): Promise<EmployeePayslipRow[]> {
    const { data, error } = await this.supabase.client
      .from('payroll_items')
      .select(
        'id, company_id, payroll_run_id, employee_id, base_salary, allowances, overtime_bonus, reimbursement_total, deductions, other_deductions, net_salary, ref_number, snapshot_bank_name, snapshot_bank_account, created_at, payroll_runs!inner(id, period_month, period_year, status, total_disbursed, paid_at)',
      )
      .eq('employee_id', employeeId)
      .eq('payroll_runs.status', 'paid')
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as EmployeePayslipRow[];
  }

  async getOwnReimbursements(employeeId: string): Promise<Reimbursement[]> {
    const { data, error } = await this.supabase.client
      .from('reimbursements')
      .select(
        'id, company_id, employee_id, title, category, amount, receipt_url, status, reviewed_by, payroll_item_id, created_at',
      )
      .eq('employee_id', employeeId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as Reimbursement[];
  }

  async submitReimbursement(params: {
    companyId: string;
    employeeId: string;
    title: string;
    category: string;
    amount: number;
    receiptFile: File;
  }): Promise<Reimbursement> {
    const ext = params.receiptFile.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeFileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storagePath = `${params.companyId}/${safeFileName}`;

    const { error: uploadError } = await this.supabase.client.storage
      .from('receipts')
      .upload(storagePath, params.receiptFile, {
        upsert: false,
      });

    if (uploadError) throw new Error(uploadError.message);

    const { data, error: insertError } = await this.supabase.client
      .from('reimbursements')
      .insert({
        company_id: params.companyId,
        employee_id: params.employeeId,
        title: params.title.trim(),
        category: params.category.trim(),
        amount: params.amount,
        receipt_url: storagePath,
        status: 'pending',
      })
      .select(
        'id, company_id, employee_id, title, category, amount, receipt_url, status, reviewed_by, payroll_item_id, created_at',
      )
      .single<Reimbursement>();

    if (insertError) throw new Error(insertError.message);
    return data;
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
}
