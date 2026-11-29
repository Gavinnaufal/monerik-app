import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  EmployeeWithDepartment,
} from '../../core/services/company-admin-data.service';
import { ToastService } from '../../shared/ui/toast/toast.service';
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

  const sampleEmployeeLinked: EmployeeWithDepartment = {
    ...sampleEmployeeNoAccount,
    profile_id: 'u-emp-1',
  };

  function setup(options?: {
    employees?: EmployeeWithDepartment[];
    getEmployeesSequence?: EmployeeWithDepartment[][];
    upsertResult?: EmployeeWithDepartment;
    upsertError?: Error;
    createAccountError?: Error;
    deleteError?: Error;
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

    const getEmployeesSpy = vi.fn();
    if (options?.getEmployeesSequence) {
      for (const batch of options.getEmployeesSequence) {
        getEmployeesSpy.mockResolvedValueOnce(batch);
      }
      getEmployeesSpy.mockResolvedValue(
        options.getEmployeesSequence[options.getEmployeesSequence.length - 1] ?? [],
      );
    } else {
      getEmployeesSpy.mockResolvedValue(options?.employees ?? [sampleEmployeeNoAccount]);
    }

    const upsertSpy = options?.upsertError
      ? vi.fn().mockRejectedValue(options.upsertError)
      : vi.fn().mockResolvedValue(options?.upsertResult ?? sampleEmployeeNoAccount);

    const createAccountSpy = options?.createAccountError
      ? vi.fn().mockRejectedValue(options.createAccountError)
      : vi.fn().mockResolvedValue({
          user_id: 'u-emp-1',
          profile_id: 'u-emp-1',
          email: 'budi@pt.co.id',
        });

    const mockAdminData = {
      getEmployees: getEmployeesSpy,
      getDepartments: vi.fn().mockResolvedValue([{ id: 'dept-1', company_id: 'comp-1', name: 'Engineering', created_at: '' }]),
      upsertEmployee: upsertSpy,
      createEmployeeAccount: createAccountSpy,
      deleteEmployee: options?.deleteError
        ? vi.fn().mockRejectedValue(options.deleteError)
        : vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      imports: [AdminEmployeesPageComponent],
      providers: [
        { provide: AuthService, useValue: mockAuth },
        { provide: CompanyAdminDataService, useValue: mockAdminData },
      ],
    });

    const fixture = TestBed.createComponent(AdminEmployeesPageComponent);
    const toastService = TestBed.inject(ToastService);
    return { fixture, getEmployeesSpy, upsertSpy, createAccountSpy, toastService };
  }

  it('displays "Belum punya akun" badge and "Buat akun login" action when profile_id is null and reloads server list after Edge Function success', async () => {
    const { fixture, getEmployeesSpy, createAccountSpy } = setup({
      getEmployeesSequence: [[sampleEmployeeNoAccount], [sampleEmployeeLinked]],
    });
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
    expect(getEmployeesSpy).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Terhubung');
    expect(el.textContent).not.toContain('Belum punya akun');
  });

  it('shows clear quota error alert inside drawer when Starter 15-employee limit is reached and refreshes list on failure', async () => {
    const { fixture, getEmployeesSpy } = setup({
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
    (el.querySelector('#emp-base') as HTMLInputElement).value = '10000000';
    el.querySelector('#emp-base')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(getEmployeesSpy).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Kuota karyawan paket tercapai');
  });

  it('saves employee data and preserves "Belum punya akun" + "Buat akun login" fallback if Edge Function fails', async () => {
    const { fixture, getEmployeesSpy, upsertSpy, createAccountSpy } = setup({
      getEmployeesSequence: [[], [sampleEmployeeNoAccount]],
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
    (el.querySelector('#emp-base') as HTMLInputElement).value = '12000000';
    el.querySelector('#emp-base')?.dispatchEvent(new Event('input'));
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
    expect(getEmployeesSpy).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Belum punya akun');
    expect(el.textContent).toContain('Buat akun login');
  });

  it('reloads employee list on saveEmployee success and shows "Tersimpan, tetapi tersembunyi oleh filter" toast with reset action when filtered out', async () => {
    const inactiveEmployee: EmployeeWithDepartment = {
      ...sampleEmployeeNoAccount,
      id: 'emp-2',
      employee_code: 'EMP-0002',
      full_name: 'Siti Rahma',
      status: 'inactive',
    };

    const { fixture, getEmployeesSpy, toastService } = setup({
      getEmployeesSequence: [[sampleEmployeeNoAccount], [sampleEmployeeNoAccount, inactiveEmployee]],
      upsertResult: inactiveEmployee,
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

    (el.querySelector('#emp-name') as HTMLInputElement).value = 'Siti Rahma';
    el.querySelector('#emp-name')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-title') as HTMLInputElement).value = 'QA Engineer';
    el.querySelector('#emp-title')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-rekening') as HTMLInputElement).value = '1122334455';
    el.querySelector('#emp-rekening')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-holder') as HTMLInputElement).value = 'Siti Rahma';
    el.querySelector('#emp-holder')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-base') as HTMLInputElement).value = '9500000';
    el.querySelector('#emp-base')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(getEmployeesSpy).toHaveBeenCalledTimes(2);
    expect(toastService.toasts().some((t) => t.message === 'Tersimpan, tetapi tersembunyi oleh filter')).toBe(
      true,
    );
    expect(el.textContent).toContain('Reset filter');

    const resetBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset filter'),
    );
    resetBtn?.click();
    fixture.detectChanges();

    expect(el.textContent).toContain('Siti Rahma');
  });

  it('reloads employee list and removes "Belum punya akun" badge when create-employee-account returns 409 already-linked', async () => {
    const { fixture, getEmployeesSpy, toastService } = setup({
      getEmployeesSequence: [[sampleEmployeeNoAccount], [sampleEmployeeLinked]],
      createAccountError: new Error('Karyawan ini sudah memiliki akun login yang tertaut.'),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const createAcctBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Buat akun login'),
    );
    createAcctBtn?.click();
    fixture.detectChanges();

    const emailInput = el.querySelector('#prov-email') as HTMLInputElement;
    emailInput.value = 'budi@pt.co.id';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const modalSubmitBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Buat Akun Login',
    );
    modalSubmitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(getEmployeesSpy).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Terhubung');
    expect(el.textContent).not.toContain('Belum punya akun');
    expect(toastService.toasts().some((t) => t.message.includes('sudah tertaut'))).toBe(true);
  });

  it('auto-formats employee salary inputs to Rupiah while submitting raw integer numbers', async () => {
    const { fixture, upsertSpy } = setup({
      getEmployeesSequence: [[sampleEmployeeNoAccount], [sampleEmployeeNoAccount]],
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

    const baseInput = el.querySelector('#emp-base') as HTMLInputElement;
    baseInput.value = '12500000';
    baseInput.dispatchEvent(new Event('input'));
    const allowanceInput = el.querySelector('#emp-allowance') as HTMLInputElement;
    allowanceInput.value = '1500000';
    allowanceInput.dispatchEvent(new Event('input'));
    const deductionInput = el.querySelector('#emp-deduction') as HTMLInputElement;
    deductionInput.value = '250000';
    deductionInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(baseInput.value).toBe('Rp 12.500.000');
    expect(allowanceInput.value).toBe('Rp 1.500.000');
    expect(deductionInput.value).toBe('Rp 250.000');

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));

    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        base_salary: 12500000,
        fixed_allowance: 1500000,
        fixed_deduction: 250000,
      }),
    );
  });

  it('rejects saving employee when base_salary is 0 and displays field validation message', async () => {
    const { fixture, upsertSpy } = setup();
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

    (el.querySelector('#emp-name') as HTMLInputElement).value = 'Andi Saputra';
    el.querySelector('#emp-name')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-title') as HTMLInputElement).value = 'Staff';
    el.querySelector('#emp-title')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-rekening') as HTMLInputElement).value = '8290444821';
    el.querySelector('#emp-rekening')?.dispatchEvent(new Event('input'));
    (el.querySelector('#emp-holder') as HTMLInputElement).value = 'Andi Saputra';
    el.querySelector('#emp-holder')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Simpan Karyawan'));
    submitBtn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(upsertSpy).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Gaji pokok wajib lebih dari Rp 0.');
  });

  it('translates raw PostgreSQL payroll_items foreign key error on delete into human-readable Indonesian', async () => {
    const { fixture, toastService } = setup({
      deleteError: new Error(
        'update or delete on table "employees" violates foreign key constraint "payroll_items_employee_id_fkey" on table "payroll_items"',
      ),
    });
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const delBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hapus'),
    );
    delBtn?.click();
    fixture.detectChanges();

    const confirmBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hapus Karyawan'),
    );
    confirmBtn?.click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 10));
    fixture.detectChanges();

    expect(
      toastService
        .toasts()
        .some((t) =>
          t.message.includes('Karyawan tidak dapat dihapus karena sudah tercatat pada riwayat siklus gaji'),
        ),
    ).toBe(true);
  });
});
