import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PaidPayslipRpcRow, Profile } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import {
  EmployeePortalDataService,
  EmployeeProfileWithDepartment,
} from '../../core/services/employee-portal-data.service';
import { EmployeePayslipsPageComponent } from './employee-payslips-page';

describe('EmployeePayslipsPageComponent', () => {
  const sampleSlip: PaidPayslipRpcRow = {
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
    company_address: 'Jl. Sudirman Kav. 45, Jakarta',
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

  const defaultProfile: Profile = {
    id: 'prof-1',
    company_id: 'comp-1',
    full_name: 'Budi Santoso',
    email: 'budi@pt.co.id',
    role: 'employee',
    created_at: '2026-01-10T00:00:00Z',
  };

  function setup(options: {
    slips?: PaidPayslipRpcRow[];
    rpcError?: Error;
    employeeProfile?: EmployeeProfileWithDepartment | null;
    delayedProfile?: Profile | null;
  }) {
    const profileSig = signal<Profile | null>(
      options.delayedProfile !== undefined ? null : defaultProfile,
    );

    const mockAuth = {
      profile: profileSig,
      company: signal(null),
      resolveCurrentProfile: vi.fn().mockImplementation(async () => {
        if (options.delayedProfile) {
          await new Promise((r) => setTimeout(r, 15));
          profileSig.set(options.delayedProfile);
        }
        return profileSig();
      }),
      ensureInitialized: vi.fn().mockResolvedValue(undefined),
    };

    const getOwnPaidPayslipsSpy = options.rpcError
      ? vi.fn().mockRejectedValue(options.rpcError)
      : vi.fn().mockResolvedValue(options.slips ?? []);

    const getOwnEmployeeProfileSpy = vi
      .fn()
      .mockResolvedValue(options.employeeProfile ?? null);

    const mockEmpData = {
      getOwnPaidPayslips: getOwnPaidPayslipsSpy,
      getOwnEmployeeProfile: getOwnEmployeeProfileSpy,
    };

    TestBed.configureTestingModule({
      imports: [EmployeePayslipsPageComponent],
      providers: [
        { provide: AuthService, useValue: mockAuth },
        { provide: EmployeePortalDataService, useValue: mockEmpData },
      ],
    });

    const fixture = TestBed.createComponent(EmployeePayslipsPageComponent);
    return {
      fixture,
      getOwnPaidPayslipsSpy,
      getOwnEmployeeProfileSpy,
    };
  }

  it('calls getOwnPaidPayslips RPC directly without serial getOwnEmployeeProfile on happy path', async () => {
    const { fixture, getOwnPaidPayslipsSpy, getOwnEmployeeProfileSpy } = setup({
      slips: [sampleSlip],
    });

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(getOwnPaidPayslipsSpy).toHaveBeenCalledTimes(1);
    expect(getOwnEmployeeProfileSpy).not.toHaveBeenCalled();
    expect(el.textContent).toContain('November 2026');
    expect(el.textContent).toContain('MNR-202611-0001');
    expect(el.textContent).toContain('PT Kreasi Nusantara Digital');
    expect(el.textContent).toContain('Jl. Sudirman Kav. 45, Jakarta');
    expect(el.textContent).toContain('Budi Santoso');
    expect(el.textContent).toContain('Rp 13.850.000');
  });

  it('shows unlinked-account empty message when RPC returns empty and employee profile_id is not linked', async () => {
    const { fixture, getOwnEmployeeProfileSpy } = setup({
      slips: [],
      employeeProfile: null,
    });

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(getOwnEmployeeProfileSpy).toHaveBeenCalledWith('prof-1', false);
    expect(el.querySelector('mnk-empty-state')).toBeTruthy();
    expect(el.textContent).toContain('Akun Anda belum tertaut ke data karyawan. Hubungi HR/Admin.');
  });

  it('shows no-paid-payslips empty message when employee is linked but no paid slips exist yet', async () => {
    const { fixture, getOwnEmployeeProfileSpy } = setup({
      slips: [],
      employeeProfile: sampleEmployee,
    });

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(getOwnEmployeeProfileSpy).toHaveBeenCalledWith('prof-1', false);
    expect(el.querySelector('mnk-empty-state')).toBeTruthy();
    expect(el.textContent).toContain('Belum ada slip gaji yang diterbitkan.');
  });

  it('shows error state with Coba Lagi when RPC fails and retries cleanly on click', async () => {
    const { fixture, getOwnPaidPayslipsSpy } = setup({
      rpcError: new Error('RPC timeout'),
    });

    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mnk-error-state')).toBeTruthy();
    expect(el.textContent).toContain('Coba Lagi');

    getOwnPaidPayslipsSpy.mockResolvedValueOnce([sampleSlip]);
    const retryBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Coba Lagi'),
    );
    expect(retryBtn).toBeTruthy();
    retryBtn?.click();

    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(getOwnPaidPayslipsSpy).toHaveBeenCalledTimes(2);
    expect(el.querySelector('mnk-error-state')).toBeFalsy();
    expect(el.textContent).toContain('MNR-202611-0001');
  });

  it('waits for auth initialization when profile signal is initially null instead of immediately showing error', async () => {
    const { fixture, getOwnPaidPayslipsSpy } = setup({
      slips: [sampleSlip],
      delayedProfile: defaultProfile,
    });

    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 35));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getOwnPaidPayslipsSpy).toHaveBeenCalledTimes(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('MNR-202611-0001');
  });

  it('shows error state with Coba Lagi when auth profile resolution times out and reloads when profile().id changes', async () => {
    const timeoutProfileSig = signal<Profile | null>(null);
    const getOwnPaidPayslipsSpy = vi.fn().mockResolvedValue([sampleSlip]);
    const resolveCurrentProfileSpy = vi
      .fn()
      .mockRejectedValue(new Error('Waktu verifikasi sesi habis. Klik Coba Lagi untuk memuat ulang.'));

    TestBed.configureTestingModule({
      imports: [EmployeePayslipsPageComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            profile: timeoutProfileSig,
            company: signal(null),
            resolveCurrentProfile: resolveCurrentProfileSpy,
            ensureInitialized: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: EmployeePortalDataService,
          useValue: {
            getOwnPaidPayslips: getOwnPaidPayslipsSpy,
            getOwnEmployeeProfile: vi.fn().mockResolvedValue(sampleEmployee),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(EmployeePayslipsPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mnk-error-state')).toBeTruthy();
    expect(el.textContent).toContain('Waktu verifikasi sesi habis');
    expect(el.textContent).toContain('Coba Lagi');

    // Now profile signal hydrates to emp -> effect automatically triggers reload!
    timeoutProfileSig.set(defaultProfile);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(getOwnPaidPayslipsSpy).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain('MNR-202611-0001');
  });
});
