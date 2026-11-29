import { inject, Injectable } from '@angular/core';
import { Employee, PaidPayslipRpcRow, Reimbursement } from '../models/database.types';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase';

export interface EmployeeProfileWithDepartment extends Employee {
  departments?: { name: string } | null;
}

@Injectable({
  providedIn: 'root',
})
export class EmployeePortalDataService {
  private readonly supabase = inject(SupabaseService);
  private readonly authService = inject(AuthService, { optional: true });

  private cachedProfileId: string | null = null;
  private cachedEmployee: EmployeeProfileWithDepartment | null = null;
  private inFlightProfile: {
    profileId: string;
    promise: Promise<EmployeeProfileWithDepartment | null>;
  } | null = null;

  constructor() {
    this.authService?.onSignOut(() => this.clearProfileCache());
  }

  clearProfileCache(): void {
    this.cachedProfileId = null;
    this.cachedEmployee = null;
    this.inFlightProfile = null;
  }

  async getOwnEmployeeProfile(
    profileId: string,
    forceRefresh = false,
  ): Promise<EmployeeProfileWithDepartment | null> {
    if (this.cachedProfileId && this.cachedProfileId !== profileId) {
      this.clearProfileCache();
    }

    if (!forceRefresh && this.cachedProfileId === profileId && this.cachedEmployee !== null) {
      return this.cachedEmployee;
    }

    if (!forceRefresh && this.inFlightProfile?.profileId === profileId) {
      return this.inFlightProfile.promise;
    }

    let request!: Promise<EmployeeProfileWithDepartment | null>;
    request = (async (): Promise<EmployeeProfileWithDepartment | null> => {
      const { data, error } = await this.supabase.client
        .from('employees')
        .select(
          'id, company_id, profile_id, department_id, employee_code, full_name, job_title, employment_type, base_salary, fixed_allowance, fixed_deduction, bank_name, bank_account_number, bank_account_holder, status, joined_at, created_at, departments(name)',
        )
        .eq('profile_id', profileId)
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      const resolved = (data as unknown as EmployeeProfileWithDepartment | null) ?? null;
      // Cache strictly non-null records; unlinked null results must never be cached.
      if (resolved !== null) {
        this.cachedProfileId = profileId;
        this.cachedEmployee = resolved;
      } else if (this.cachedProfileId === profileId) {
        this.cachedEmployee = null;
      }
      return resolved;
    })().finally(() => {
      if (this.inFlightProfile?.promise === request) {
        this.inFlightProfile = null;
      }
    });

    this.inFlightProfile = { profileId, promise: request };
    return request;
  }

  async getOwnPaidPayslips(): Promise<PaidPayslipRpcRow[]> {
    const { data, error } = await this.supabase.client.rpc('get_my_paid_payslips');

    if (error) throw new Error(error.message);
    return (data ?? []) as PaidPayslipRpcRow[];
  }

  async getOwnReimbursements(employeeId?: string): Promise<Reimbursement[]> {
    let query = this.supabase.client
      .from('reimbursements')
      .select(
        'id, company_id, employee_id, title, category, amount, receipt_url, status, reviewed_by, payroll_item_id, created_at',
      )
      .order('created_at', { ascending: false });

    if (employeeId) {
      query = query.eq('employee_id', employeeId);
    }

    const { data, error } = await query;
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
