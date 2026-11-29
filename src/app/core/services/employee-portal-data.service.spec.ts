import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PaidPayslipRpcRow } from '../models/database.types';
import { AuthService } from './auth.service';
import { EmployeePortalDataService, EmployeeProfileWithDepartment } from './employee-portal-data.service';
import { SupabaseService } from './supabase';

describe('EmployeePortalDataService', () => {
  function setup() {
    let signOutCallback: (() => void) | null = null;
    const uploadSpy = vi.fn().mockResolvedValue({ error: null });
    const createSignedUrlSpy = vi
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'https://signed.example/emp-receipt.jpg' }, error: null });

    const sampleRpcSlip: PaidPayslipRpcRow = {
      payroll_item_id: 'item-1',
      payroll_run_id: 'run-1',
      period_month: 11,
      period_year: 2026,
      paid_at: '2026-11-25T10:00:00Z',
      ref_number: 'MNR-202611-0001',
      base_salary: 12000000,
      allowances: 1500000,
      overtime_bonus: 500000,
      reimbursement_total: 250000,
      deductions: 400000,
      other_deductions: 0,
      net_salary: 13850000,
      snapshot_bank_name: 'BCA',
      snapshot_bank_account: '8290444821',
      employee_code: 'EMP-0001',
      employee_name: 'Budi Santoso',
      job_title: 'Senior Engineer',
      company_name: 'PT Kreasi Nusantara Digital',
      company_address: 'Jl. Jend. Sudirman 45',
      company_logo_url: null,
    };

    const sampleEmployee: EmployeeProfileWithDepartment = {
      id: 'emp-1',
      company_id: 'comp-1',
      profile_id: 'prof-1',
      department_id: 'dept-1',
      employee_code: 'EMP-0001',
      full_name: 'Budi Santoso',
      job_title: 'Senior Engineer',
      employment_type: 'permanent',
      base_salary: 12000000,
      fixed_allowance: 1500000,
      fixed_deduction: 400000,
      bank_name: 'BCA',
      bank_account_number: '8290444821',
      bank_account_holder: 'Budi Santoso',
      status: 'active',
      joined_at: '2026-01-10',
      created_at: '2026-01-10T00:00:00Z',
      departments: { name: 'Engineering' },
    };

    const singleSpy = vi.fn().mockResolvedValue({
      data: {
        id: 'reimb-1',
        company_id: 'comp-1',
        employee_id: 'emp-1',
        title: 'Transport Klien',
        category: 'Transport Klien',
        amount: 250000,
        receipt_url: 'comp-1/struk.jpg',
        status: 'pending',
        reviewed_by: null,
        payroll_item_id: null,
        created_at: '2026-11-25T08:00:00Z',
      },
      error: null,
    });

    const maybeSingleSpy = vi.fn().mockResolvedValue({ data: sampleEmployee, error: null });
    const orderSpy = vi.fn().mockImplementation(() => ({
      eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
        Promise.resolve({ data: [], error: null }).then(resolve),
    }));

    const eqSecondSpy = vi.fn().mockReturnValue({ order: orderSpy });
    const eqFirstSpy = vi.fn().mockImplementation(() => ({
      eq: eqSecondSpy,
      order: orderSpy,
      maybeSingle: maybeSingleSpy,
    }));

    const selectSpy = vi.fn().mockImplementation(() => ({
      eq: eqFirstSpy,
      order: orderSpy,
      single: singleSpy,
    }));

    const insertSpy = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnValue({ single: singleSpy }),
    }));

    const fromSpy = vi.fn().mockImplementation(() => ({
      select: selectSpy,
      insert: insertSpy,
    }));

    const rpcSpy = vi.fn().mockResolvedValue({ data: [sampleRpcSlip], error: null });

    const mockClient = {
      from: fromSpy,
      rpc: rpcSpy,
      storage: {
        from: vi.fn().mockReturnValue({
          upload: uploadSpy,
          createSignedUrl: createSignedUrlSpy,
        }),
      },
    };

    const mockAuth = {
      onSignOut: vi.fn().mockImplementation((cb: () => void) => {
        signOutCallback = cb;
        return () => {
          signOutCallback = null;
        };
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: SupabaseService, useValue: { client: mockClient } },
        { provide: AuthService, useValue: mockAuth },
      ],
    });

    return {
      service: TestBed.inject(EmployeePortalDataService),
      fromSpy,
      rpcSpy,
      selectSpy,
      eqFirstSpy,
      eqSecondSpy,
      maybeSingleSpy,
      insertSpy,
      uploadSpy,
      createSignedUrlSpy,
      storageFromSpy: mockClient.storage.from,
      triggerSignOut: () => signOutCallback?.(),
    };
  }

  it('calls get_my_paid_payslips RPC instead of joining payroll_runs', async () => {
    const { service, fromSpy, rpcSpy } = setup();

    const slips = await service.getOwnPaidPayslips();

    expect(rpcSpy).toHaveBeenCalledWith('get_my_paid_payslips');
    expect(fromSpy).not.toHaveBeenCalledWith('payroll_items');
    expect(slips).toHaveLength(1);
    expect(slips[0].ref_number).toBe('MNR-202611-0001');
    expect(slips[0].net_salary).toBe(13850000);
  });

  it('caches getOwnEmployeeProfile per profileId and invalidates cache on sign out', async () => {
    const { service, maybeSingleSpy, triggerSignOut } = setup();

    const [first, second] = await Promise.all([
      service.getOwnEmployeeProfile('prof-1'),
      service.getOwnEmployeeProfile('prof-1'),
    ]);
    expect(first?.id).toBe('emp-1');
    expect(second?.id).toBe('emp-1');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(1);

    await service.getOwnEmployeeProfile('prof-1');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(1);

    triggerSignOut();
    await service.getOwnEmployeeProfile('prof-1');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(2);
  });

  it('does not cache null or error results and clears cache when profileId changes', async () => {
    const { service, maybeSingleSpy } = setup();

    maybeSingleSpy.mockResolvedValueOnce({ data: null, error: null });
    const unlinked = await service.getOwnEmployeeProfile('prof-1');
    expect(unlinked).toBeNull();
    expect(maybeSingleSpy).toHaveBeenCalledTimes(1);

    // Next call must re-query DB rather than returning cached null
    const linked = await service.getOwnEmployeeProfile('prof-1');
    expect(linked?.id).toBe('emp-1');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(2);

    // Switching profileId clears previous cache
    await service.getOwnEmployeeProfile('prof-2');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(3);

    // Transient error is never cached
    maybeSingleSpy.mockResolvedValueOnce({ data: null, error: { message: 'Network hiccup' } });
    await expect(service.getOwnEmployeeProfile('prof-3')).rejects.toThrow('Network hiccup');
    await service.getOwnEmployeeProfile('prof-3');
    expect(maybeSingleSpy).toHaveBeenCalledTimes(5);
  });

  it('uploads receipt file to private receipts/{company_id}/ path and inserts pending reimbursement', async () => {
    const { service, storageFromSpy, uploadSpy, fromSpy, insertSpy } = setup();
    const fakeFile = new File(['receipt-bytes'], 'struk-grab.png', { type: 'image/png' });

    const created = await service.submitReimbursement({
      companyId: 'comp-1',
      employeeId: 'emp-1',
      title: 'GrabCar Meeting',
      category: 'Transport Klien',
      amount: 125000,
      receiptFile: fakeFile,
    });

    expect(storageFromSpy).toHaveBeenCalledWith('receipts');
    const uploadedPath = uploadSpy.mock.calls[0]?.[0] as string;
    expect(uploadedPath.startsWith('comp-1/')).toBe(true);
    expect(uploadedPath.endsWith('.png')).toBe(true);

    expect(fromSpy).toHaveBeenCalledWith('reimbursements');
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        company_id: 'comp-1',
        employee_id: 'emp-1',
        title: 'GrabCar Meeting',
        amount: 125000,
        receipt_url: uploadedPath,
        status: 'pending',
      }),
    );
    expect(created.status).toBe('pending');
  });

  it('creates 15-minute signed URL for receipt preview and fetches own reimbursements without extra employeeId filter', async () => {
    const { service, fromSpy, storageFromSpy, createSignedUrlSpy } = setup();

    await service.getOwnReimbursements();
    expect(fromSpy).toHaveBeenCalledWith('reimbursements');

    const url = await service.getReceiptSignedUrl('comp-1/struk.jpg');
    expect(storageFromSpy).toHaveBeenCalledWith('receipts');
    expect(createSignedUrlSpy).toHaveBeenCalledWith('comp-1/struk.jpg', 900);
    expect(url).toBe('https://signed.example/emp-receipt.jpg');
  });
});
