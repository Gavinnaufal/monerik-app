import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PayrollRun } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  PayrollItemWithEmployee,
} from '../../core/services/company-admin-data.service';
import { AdminPayrollPageComponent } from './admin-payroll-page';

describe('AdminPayrollPageComponent', () => {
  const sampleRun: PayrollRun = {
    id: 'run-1',
    company_id: 'comp-1',
    period_month: 11,
    period_year: 2026,
    status: 'draft',
    total_disbursed: 14850000,
    paid_at: null,
    created_by: 'adm-1',
    created_at: '2026-11-25T00:00:00Z',
  };

  const sampleItem: PayrollItemWithEmployee = {
    id: 'item-0042',
    company_id: 'comp-1',
    payroll_run_id: 'run-1',
    employee_id: 'emp-1',
    base_salary: 14000000,
    allowances: 1500000,
    overtime_bonus: 500000,
    reimbursement_total: 385000,
    deductions: 1200000,
    other_deductions: 335000,
    net_salary: 14850000,
    ref_number: 'MNR-202611-0001',
    snapshot_bank_name: 'BCA',
    snapshot_bank_account: '829044124821',
    created_at: '2026-11-25T00:00:00Z',
    employees: {
      employee_code: 'EMP-0014',
      full_name: 'Budi Santoso',
      job_title: 'Senior Engineer',
      employment_type: 'permanent',
      status: 'active',
      departments: { name: 'Engineering' },
    },
  };

  function setup(options: { runs?: PayrollRun[]; items?: PayrollItemWithEmployee[]; failLoad?: boolean }) {
    const mockAuth = {
      profile: signal({
        id: 'adm-1',
        company_id: 'comp-1',
        role: 'company_admin',
        full_name: 'Rina Hartono',
        email: 'rina@monerik.id',
        created_at: '',
      }),
    };

    const generateSpy = vi.fn().mockResolvedValue('run-1');
    const markPaidSpy = vi.fn().mockResolvedValue(undefined);
    const getRunsSpy = options.failLoad
      ? vi.fn().mockRejectedValue(new Error('Koneksi terputus'))
      : vi.fn().mockResolvedValue(options.runs ?? []);

    const mockData = {
      getPayrollRuns: getRunsSpy,
      getPayrollItems: vi.fn().mockResolvedValue(options.items ?? []),
      generatePayrollRun: generateSpy,
      markPayrollPaid: markPaidSpy,
      updatePayrollItemAdjustment: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      imports: [AdminPayrollPageComponent],
      providers: [
        { provide: AuthService, useValue: mockAuth },
        { provide: CompanyAdminDataService, useValue: mockData },
      ],
    });

    const fixture = TestBed.createComponent(AdminPayrollPageComponent);
    return { fixture, generateSpy, markPaidSpy, getRunsSpy, mockData };
  }

  it('shows empty state with CTA when no payroll runs exist', async () => {
    const { fixture } = setup({ runs: [] });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mnk-empty-state')).toBeTruthy();
    expect(el.textContent).toContain('Buat Siklus Gaji Pertama');
  });

  it('shows error state with Coba Lagi when Supabase query fails', async () => {
    const { fixture } = setup({ failLoad: true });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mnk-error-state')).toBeTruthy();
    expect(el.textContent).toContain('Coba Lagi');
  });

  it('renders ref_number from DB, masked bank account, and calls mark_payroll_paid RPC', async () => {
    const { fixture, markPaidSpy } = setup({ runs: [sampleRun], items: [sampleItem] });
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Budi Santoso');
    expect(el.textContent).toContain('MNR-202611-0001');
    expect(el.textContent).toContain('•••• •••• 4821');
    expect(el.textContent).toContain('Rp 14.850.000');

    const markBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tandai Dibayar'),
    );
    expect(markBtn).toBeTruthy();
    markBtn?.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ya, Tandai Dibayar'),
    );
    confirmBtn?.click();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(markPaidSpy).toHaveBeenCalledWith('run-1');
  });

  it('calls updatePayrollItemAdjustment RPC with overtime_bonus and other_deductions and reloads DB totals', async () => {
    const updatedItem: PayrollItemWithEmployee = {
      ...sampleItem,
      overtime_bonus: 1000000,
      net_salary: 15350000,
    };
    const updatedRun: PayrollRun = {
      ...sampleRun,
      total_disbursed: 15350000,
    };

    const { fixture, getRunsSpy, mockData } = setup({ runs: [sampleRun], items: [sampleItem] });
    getRunsSpy.mockResolvedValueOnce([sampleRun]).mockResolvedValueOnce([updatedRun]);
    mockData.getPayrollItems.mockResolvedValueOnce([sampleItem]).mockResolvedValueOnce([updatedItem]);

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    const saveBtn = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Simpan Penyesuaian Baris'),
    );
    expect(saveBtn).toBeTruthy();
    saveBtn?.click();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    expect(mockData.updatePayrollItemAdjustment).toHaveBeenCalledWith('item-0042', 500000, 335000);
    expect(getRunsSpy).toHaveBeenCalledTimes(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Rp 15.350.000');
  });

  it('shows inline error + retry button when selectRun fails to load payroll_items and recovers on retry', async () => {
    const { fixture, mockData } = setup({ runs: [sampleRun], items: [sampleItem] });
    mockData.getPayrollItems
      .mockRejectedValueOnce(new Error('Gagal mengambil baris item'))
      .mockResolvedValueOnce([sampleItem]);

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Gagal memuat daftar slip gaji');
    expect(el.textContent).toContain('Gagal mengambil baris item');

    const retryBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Coba Lagi'),
    );
    expect(retryBtn).toBeTruthy();
    retryBtn?.click();

    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    expect(mockData.getPayrollItems).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Budi Santoso');
    expect(el.textContent).toContain('MNR-202611-0001');
  });

  it('automatically switches selectedRun to newly generated payroll run from RPC without needing F5', async () => {
    const olderRun: PayrollRun = {
      ...sampleRun,
      id: 'run-oct',
      period_month: 10,
      period_year: 2026,
      status: 'paid',
      total_disbursed: 12000000,
    };
    const newRun: PayrollRun = {
      ...sampleRun,
      id: 'run-nov',
      period_month: 11,
      period_year: 2026,
      status: 'draft',
      total_disbursed: 14850000,
    };

    const { fixture, getRunsSpy, generateSpy, mockData } = setup({
      runs: [olderRun],
      items: [sampleItem],
    });
    generateSpy.mockResolvedValueOnce('run-nov');
    getRunsSpy.mockResolvedValueOnce([olderRun]).mockResolvedValueOnce([newRun, olderRun]);
    mockData.getPayrollItems
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...sampleItem, payroll_run_id: 'run-nov' }]);

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Oktober 2026');

    const genBtn = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Buat Siklus Gaji'),
    );
    expect(genBtn).toBeTruthy();
    genBtn?.click();

    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    expect(generateSpy).toHaveBeenCalledWith(11, 2026);
    expect(mockData.getPayrollItems).toHaveBeenLastCalledWith('run-nov');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Alur Siklus Gaji — November 2026');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('MNR-202611-0001');
  });

  it('updates DOM input and server totals deterministically across 3 consecutive saveItemAdjustment clicks', async () => {
    const itemV1: PayrollItemWithEmployee = { ...sampleItem, overtime_bonus: 1000000, net_salary: 15350000 };
    const itemV2: PayrollItemWithEmployee = { ...sampleItem, overtime_bonus: 1500000, net_salary: 15850000 };
    const itemV3: PayrollItemWithEmployee = { ...sampleItem, overtime_bonus: 2000000, net_salary: 16350000 };
    const runV1: PayrollRun = { ...sampleRun, total_disbursed: 15350000 };
    const runV2: PayrollRun = { ...sampleRun, total_disbursed: 15850000 };
    const runV3: PayrollRun = { ...sampleRun, total_disbursed: 16350000 };

    const { fixture, getRunsSpy, mockData } = setup({ runs: [sampleRun], items: [sampleItem] });
    getRunsSpy
      .mockResolvedValueOnce([sampleRun])
      .mockResolvedValueOnce([runV1])
      .mockResolvedValueOnce([runV2])
      .mockResolvedValueOnce([runV3]);
    mockData.getPayrollItems
      .mockResolvedValueOnce([sampleItem])
      .mockResolvedValueOnce([itemV1])
      .mockResolvedValueOnce([itemV2])
      .mockResolvedValueOnce([itemV3]);

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const steps: [string, string, number, string][] = [
      ['1000000', 'Rp 1.000.000', 1000000, 'Rp 15.350.000'],
      ['1500000', 'Rp 1.500.000', 1500000, 'Rp 15.850.000'],
      ['2000000', 'Rp 2.000.000', 2000000, 'Rp 16.350.000'],
    ];

    for (const [rawInput, formattedInput, expectedArg, expectedCurrency] of steps) {
      const overtimeInput = el.querySelector('#adj-overtime') as HTMLInputElement;
      expect(overtimeInput).toBeTruthy();
      overtimeInput.value = rawInput;
      overtimeInput.dispatchEvent(new Event('input'));
      expect(overtimeInput.value).toBe(formattedInput);
      fixture.detectChanges();

      const saveBtn = Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Simpan Penyesuaian Baris'),
      );
      saveBtn?.click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 10));
      fixture.detectChanges();

      expect(mockData.updatePayrollItemAdjustment).toHaveBeenLastCalledWith('item-0042', expectedArg, 335000);
      expect(overtimeInput.value).toBe(formattedInput);
      expect(el.textContent).toContain(expectedCurrency);
    }
  });
});
