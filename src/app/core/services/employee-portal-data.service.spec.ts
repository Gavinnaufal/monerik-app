import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { EmployeePortalDataService } from './employee-portal-data.service';
import { SupabaseService } from './supabase';

describe('EmployeePortalDataService', () => {
  function setup() {
    const uploadSpy = vi.fn().mockResolvedValue({ error: null });
    const createSignedUrlSpy = vi
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'https://signed.example/emp-receipt.jpg' }, error: null });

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

    const maybeSingleSpy = vi.fn().mockResolvedValue({ data: null, error: null });
    const orderSpy = vi.fn().mockResolvedValue({ data: [], error: null });

    const eqSecondSpy = vi.fn().mockReturnValue({ order: orderSpy });
    const eqFirstSpy = vi.fn().mockImplementation(() => ({
      eq: eqSecondSpy,
      order: orderSpy,
      maybeSingle: maybeSingleSpy,
    }));

    const selectSpy = vi.fn().mockImplementation(() => ({
      eq: eqFirstSpy,
      single: singleSpy,
    }));

    const insertSpy = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnValue({ single: singleSpy }),
    }));

    const fromSpy = vi.fn().mockImplementation(() => ({
      select: selectSpy,
      insert: insertSpy,
    }));

    const mockClient = {
      from: fromSpy,
      storage: {
        from: vi.fn().mockReturnValue({
          upload: uploadSpy,
          createSignedUrl: createSignedUrlSpy,
        }),
      },
    };

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mockClient } }],
    });

    return {
      service: TestBed.inject(EmployeePortalDataService),
      fromSpy,
      selectSpy,
      eqFirstSpy,
      eqSecondSpy,
      insertSpy,
      uploadSpy,
      createSignedUrlSpy,
      storageFromSpy: mockClient.storage.from,
    };
  }

  it('fetches only paid payslips from payroll_items joined with payroll_runs', async () => {
    const { service, fromSpy, selectSpy, eqFirstSpy, eqSecondSpy } = setup();

    await service.getOwnPaidPayslips('emp-1');

    expect(fromSpy).toHaveBeenCalledWith('payroll_items');
    const selectedCols = selectSpy.mock.calls[0]?.[0] as string;
    expect(selectedCols).toContain('net_salary');
    expect(selectedCols).toContain('overtime_bonus');
    expect(selectedCols).toContain('other_deductions');
    expect(selectedCols).toContain('ref_number');
    expect(selectedCols).toContain('reimbursement_total');
    expect(selectedCols).toContain('payroll_runs!inner');
    expect(eqFirstSpy).toHaveBeenCalledWith('employee_id', 'emp-1');
    expect(eqSecondSpy).toHaveBeenCalledWith('payroll_runs.status', 'paid');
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

  it('loads own employee profile and creates 15-minute signed URL for receipt preview', async () => {
    const { service, fromSpy, storageFromSpy, createSignedUrlSpy } = setup();

    await service.getOwnEmployeeProfile('prof-1');
    expect(fromSpy).toHaveBeenCalledWith('employees');

    const url = await service.getReceiptSignedUrl('comp-1/struk.jpg');
    expect(storageFromSpy).toHaveBeenCalledWith('receipts');
    expect(createSignedUrlSpy).toHaveBeenCalledWith('comp-1/struk.jpg', 900);
    expect(url).toBe('https://signed.example/emp-receipt.jpg');
  });
});
