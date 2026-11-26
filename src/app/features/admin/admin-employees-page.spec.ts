import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  EmployeeWithDepartment,
} from '../../core/services/company-admin-data.service';
import { AdminEmployeesPageComponent } from './admin-employees-page';

describe('AdminEmployeesPageComponent', () => {
  const sampleEmployeeNoAccount: EmployeeWithDepartment = {
    id: 'emp-1',
    company_id: 'comp-1',
    profile_id: null,
    department_id: 'dept-1',
    employee_code: 'EMP-0001',
    full_name: 'Budi Santoso',
    job_title: 'Senior Engineer',
    employment_type: 'permanent',
    base_salary: 12000000,
    fixed_allowance: 1500000,
    fixed_deduction: 500000,
    bank_name: 'BCA',
    bank_account_number: '8290444821',
    bank_account_holder: 'Budi Santoso',
    status: 'active',
    joined_at: '2026-11-01',
    created_at: '2026-11-01T00:00:00Z',
    departments: { name: 'Engineering' },
  };

  function setup(options?: {
    employees?: EmployeeWithDepartment[];
    upsertError?: Error;
    createAccountError?: Error;
  }) {
    const mockAuth = {
      profile: signal({
        id: 'adm-1',
        company_id: 'comp-1',
        role: 'company_admin',
        full_name: 'Rina Hartono',
        email: 'rina@pt.co.id',
        created_at: '',
      }),
    };

    const upsertSpy = options?.upsertError
      ? vi.fn().mockRejectedValue(options.upsertError)
      : vi.fn().mockResolvedValue(sampleEmployeeNoAccount);

    const createAccountSpy = options?.createAccountError
      ? vi.fn().mockRejectedValue(options.createAccountError)
      : vi.fn().mockResolvedValue({
          user_id: 'u-emp-1',
          profile_id: 'u-emp-1',
          email: 'budi@pt.co.id',
        });

    const mockAdminData = {
      getEmployees: vi.fn().mockResolvedValue(options?.employees ?? [sampleEmployeeNoAccount]),
      getDepartments: vi.fn().mockResolvedValue([{ id: 'dept-1', company_id: 'comp-1', name: 'Engineering', created_at: '' }]),
      upsertEmployee: upsertSpy,
      createEmployeeAccount: createAccountSpy,
      deleteEmployee: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      imports: [AdminEmployeesPageComponent],
      providers: [
        { provide: AuthService, useValue: mockAuth },
        { provide: CompanyAdminDataService, useValue: mockAdminData },
      ],
    });

    const fixture = TestBed.createComponent(AdminEmployeesPageComponent);
    return { fixture, upsertSpy, createAccountSpy };
  }

  it('displays "Belum punya akun" badge and "Buat akun login" action when profile_id is null and provisions via Edge Function', async () => {
    const { fixture, createAccountSpy } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Belum punya akun');

    const createAcctBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Buat akun login'),
    );
    expect(createAcctBtn).toBeTruthy();
    createAcctBtn?.click();
    fixture.detectChanges();

    const emailInput = el.querySelector('#prov-email') as HTMLInputElement;
    const passInput = el.querySelector('#prov-pass') as HTMLInputElement;
    expect(emailInput).toBeTruthy();
    expect(passInput).toBeTruthy();

    emailInput.value = 'budi@pt.co.id';
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = 'Rahasia123!';
    passInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const modalSubmitBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Buat Akun Login',
    );
    expect(modalSubmitBtn).toBeTruthy();
    modalSubmitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(createAccountSpy).toHaveBeenCalledWith({
      employee_id: 'emp-1',
      email: 'budi@pt.co.id',
      password: 'Rahasia123!',
    });
    expect(el.textContent).toContain('Terhubung');
  });

  it('shows clear quota error alert inside drawer when Starter 15-employee limit is reached', async () => {
    const { fixture } = setup({
      upsertError: new Error('Kuota karyawan paket tercapai. Upgrade paket untuk menambah karyawan.'),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const addBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tambah Karyawan'),
    );
    addBtn?.click();
    fixture.detectChanges();

    (el.querySelector('#emp-name') as HTMLInputElement).value = 'Karyawan Ke-16';
    el.querySelector('#emp-name')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-title') as HTMLInputElement).value = 'Engineer';
    el.querySelector('#emp-title')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-rekening') as HTMLInputElement).value = '1234567890';
    el.querySelector('#emp-rekening')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-holder') as HTMLInputElement).value = 'Karyawan Ke-16';
    el.querySelector('#emp-holder')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(el.textContent).toContain('Kuota karyawan paket tercapai');
  });

  it('saves employee data and preserves "Belum punya akun" + "Buat akun login" fallback if Edge Function fails', async () => {
    const { fixture, upsertSpy, createAccountSpy } = setup({
      employees: [],
      createAccountError: new Error('Edge Function tidak terjangkau'),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const addBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tambah Karyawan'),
    );
    addBtn?.click();
    fixture.detectChanges();

    (el.querySelector('#emp-name') as HTMLInputElement).value = 'Budi Santoso';
    el.querySelector('#emp-name')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-title') as HTMLInputElement).value = 'Senior Engineer';
    el.querySelector('#emp-title')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-rekening') as HTMLInputElement).value = '8290444821';
    el.querySelector('#emp-rekening')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-holder') as HTMLInputElement).value = 'Budi Santoso';
    el.querySelector('#emp-holder')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-login-email') as HTMLInputElement).value = 'budi@pt.co.id';
    el.querySelector('#emp-login-email')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-temp-pass') as HTMLInputElement).value = 'Rahasia123!';
    el.querySelector('#emp-temp-pass')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect(createAccountSpy).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain('Belum punya akun');
    expect(el.textContent).toContain('Buat akun login');
  });
});
