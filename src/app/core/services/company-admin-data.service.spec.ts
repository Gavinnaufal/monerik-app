import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CompanyAdminDataService } from './company-admin-data.service';
import { SupabaseService } from './supabase';

describe('CompanyAdminDataService', () => {
  function setup() {
    const rpcSpy = vi.fn().mockImplementation(async (fnName: string) => {
      if (fnName === 'generate_payroll_run') {
        return { data: 'run-new-1', error: null };
      }
      if (fnName === 'get_admin_dashboard_kpi') {
        return {
          data: {
            current_total: 14850000,
            previous_total: 14000000,
            pending_claims: 2,
            employee_count: 10,
            quota: 15,
            plan: 'starter',
            trend_6m: [],
            dept_cost: [],
          },
          error: null,
        };
      }
      return { data: null, error: null };
    });

    const functionsInvokeSpy = vi.fn().mockResolvedValue({
      data: { user_id: 'u-emp-1', profile_id: 'u-emp-1', email: 'budi@pt.co.id' },
      error: null,
    });

    const createSignedUrlSpy = vi
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'https://signed.example/receipt.jpg' }, error: null });

    const singleSpy = vi.fn().mockResolvedValue({ data: { id: 'rec-1' }, error: null });
    const limitSpy = vi.fn().mockResolvedValue({ data: [], error: null });
    const orderSpy = vi.fn().mockImplementation(() => ({
      data: [],
      error: null,
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
      limit: limitSpy,
    }));

    const selectSpy = vi.fn().mockImplementation(() => ({
      eq: vi.fn().mockImplementation(() => ({
        order: orderSpy,
      })),
      single: singleSpy,
    }));

    const eqMutationSpy = vi.fn().mockResolvedValue({ error: null });

    const insertSpy = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnValue({ single: singleSpy }),
    }));

    const updateSpy = vi.fn().mockImplementation(() => ({
      eq: eqMutationSpy,
    }));

    const deleteSpy = vi.fn().mockImplementation(() => ({
      eq: vi.fn().mockResolvedValue({ error: null }),
    }));

    const fromSpy = vi.fn().mockImplementation(() => ({
      select: selectSpy,
      insert: insertSpy,
      update: updateSpy,
      delete: deleteSpy,
    }));

    const mockClient = {
      from: fromSpy,
      rpc: rpcSpy,
      functions: {
        invoke: functionsInvokeSpy,
      },
      storage: {
        from: vi.fn().mockReturnValue({
          createSignedUrl: createSignedUrlSpy,
        }),
      },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mockClient } }],
    });

    return {
      service: TestBed.inject(CompanyAdminDataService),
      fromSpy,
      selectSpy,
      insertSpy,
      updateSpy,
      deleteSpy,
      rpcSpy,
      functionsInvokeSpy,
      createSignedUrlSpy,
      storageFromSpy: mockClient.storage.from,
    };
  }

  it('queries payroll_runs and payroll_items with 0002 columns (ref_number, overtime_bonus, other_deductions)', async () => {
    const { service, fromSpy, selectSpy } = setup();

    await service.getPayrollRuns('comp-1');
    expect(fromSpy).toHaveBeenCalledWith('payroll_runs');
    expect(selectSpy.mock.calls[0]?.[0]).toContain('total_disbursed');

    await service.getPayrollItems('run-1');
    expect(fromSpy).toHaveBeenCalledWith('payroll_items');
    const itemCols = selectSpy.mock.calls[1]?.[0] as string;
    expect(itemCols).toContain('ref_number');
    expect(itemCols).toContain('overtime_bonus');
    expect(itemCols).toContain('other_deductions');
  });

  it('delegates payroll run creation, payment lock, item adjustment, company profile, and dashboard KPI exclusively to Supabase RPCs', async () => {
    const { service, rpcSpy, fromSpy } = setup();

    const runId = await service.generatePayrollRun(11, 2026);
    expect(runId).toBe('run-new-1');
    expect(rpcSpy).toHaveBeenCalledWith('generate_payroll_run', { p_month: 11, p_year: 2026 });

    await service.markPayrollPaid('run-new-1');
    expect(rpcSpy).toHaveBeenCalledWith('mark_payroll_paid', { p_run_id: 'run-new-1' });

    await service.updatePayrollItemAdjustment('item-1', 500000, 120000);
    expect(rpcSpy).toHaveBeenCalledWith('update_payroll_item_adjustment', {
      p_item_id: 'item-1',
      p_overtime_bonus: 500000,
      p_other_deductions: 120000,
    });

    await service.updateCompanyProfile({
      name: 'PT Monerik Sejahtera',
      industry: 'Fintech',
      address: 'Jl. Sudirman 45',
      logo_url: 'https://cdn.example/logo.png',
    });
    expect(rpcSpy).toHaveBeenCalledWith('update_company_profile', {
      p_name: 'PT Monerik Sejahtera',
      p_industry: 'Fintech',
      p_address: 'Jl. Sudirman 45',
      p_logo_url: 'https://cdn.example/logo.png',
    });

    const kpi = await service.getAdminDashboardKpi(11, 2026);
    expect(rpcSpy).toHaveBeenCalledWith('get_admin_dashboard_kpi', { p_month: 11, p_year: 2026 });
    expect(kpi.current_total).toBe(14850000);

    // Ensure no direct .from('payroll_items' | 'payroll_runs' | 'companies') mutations occurred
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it('invokes create-employee-account Edge Function to provision employee login', async () => {
    const { service, functionsInvokeSpy } = setup();

    const res = await service.createEmployeeAccount({
      employee_id: 'emp-1',
      email: 'budi@pt.co.id',
      password: 'Password123!',
    });

    expect(functionsInvokeSpy).toHaveBeenCalledWith('create-employee-account', {
      body: {
        employee_id: 'emp-1',
        email: 'budi@pt.co.id',
        password: 'Password123!',
      },
    });
    expect(res.profile_id).toBe('u-emp-1');
  });

  it('approves and rejects reimbursements updating ONLY the status field', async () => {
    const { service, storageFromSpy, createSignedUrlSpy, fromSpy, updateSpy } = setup();

    const signedUrl = await service.getReceiptSignedUrl('comp-1/struk.jpg');
    expect(storageFromSpy).toHaveBeenCalledWith('receipts');
    expect(createSignedUrlSpy).toHaveBeenCalledWith('comp-1/struk.jpg', 900);
    expect(signedUrl).toBe('https://signed.example/receipt.jpg');

    await service.approveReimbursement('reimb-1');
    expect(fromSpy).toHaveBeenCalledWith('reimbursements');
    expect(updateSpy).toHaveBeenNthCalledWith(1, { status: 'approved' });

    await service.rejectReimbursement('reimb-1');
    expect(updateSpy).toHaveBeenNthCalledWith(2, { status: 'rejected' });
  });

  it('performs CRUD on departments, employees (with 0002 fields), and reads audit_logs', async () => {
    const { service, fromSpy, insertSpy } = setup();

    await service.createDepartment('comp-1', 'Engineering');
    expect(fromSpy).toHaveBeenCalledWith('departments');
    expect(insertSpy).toHaveBeenCalledWith({ company_id: 'comp-1', name: 'Engineering' });

    await service.upsertEmployee({
      company_id: 'comp-1',
      department_id: 'dept-1',
      employee_code: 'EMP-001',
      full_name: 'Budi Santoso',
      job_title: 'Engineer',
      employment_type: 'permanent',
      base_salary: 12500000,
      fixed_allowance: 1500000,
      fixed_deduction: 500000,
      bank_name: 'BCA',
      bank_account_number: '8290444821',
      bank_account_holder: 'Budi Santoso',
      status: 'active',
      joined_at: '2026-11-25',
    });
    expect(fromSpy).toHaveBeenCalledWith('employees');
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        employment_type: 'permanent',
        fixed_allowance: 1500000,
        fixed_deduction: 500000,
      }),
    );

    await service.getAuditLogs('comp-1');
    expect(fromSpy).toHaveBeenCalledWith('audit_logs');
  });
});
