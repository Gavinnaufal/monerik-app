import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Profile, UserRole } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import { LoginPageComponent } from './login-page';

describe('LoginPageComponent', () => {
  function setup(options?: { initialized?: boolean; signInProfile?: Profile | null; errorMessage?: string | null }) {
    const signInSpy = vi.fn().mockResolvedValue({
      profile: options?.signInProfile ?? null,
      errorMessage: options?.errorMessage ?? null,
    });

    const mockAuth = {
      initialized: signal(options?.initialized ?? true),
      ensureInitialized: vi.fn().mockResolvedValue(undefined),
      signInWithPassword: signInSpy,
      getHomeRouteByRole: (role: UserRole) =>
        role === 'company_admin'
          ? '/admin/dashboard'
          : role === 'employee'
            ? '/employee/payslips'
            : '/superadmin/dashboard',
    };

    TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuth }],
    });

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    return { fixture, signInSpy, navigateSpy };
  }

  it('shows loading skeleton while session initialization is pending', () => {
    const { fixture } = setup({ initialized: false });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('mnk-loading-skeleton')).toBeTruthy();
    expect(el.querySelector('form')).toBeNull();
  });

  it('redirects authenticated employee to /employee/payslips after valid login', async () => {
    const empProfile: Profile = {
      id: 'emp-1',
      company_id: 'c1',
      full_name: 'Budi Santoso',
      email: 'budi@kreasinusantara.co.id',
      role: 'employee',
      created_at: '',
    };
    const { fixture, signInSpy, navigateSpy } = setup({ signInProfile: empProfile });
    const el = fixture.nativeElement as HTMLElement;

    const emailInput = el.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = el.querySelector('#login-password') as HTMLInputElement;
    emailInput.value = 'budi@kreasinusantara.co.id';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'rahasia123';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(signInSpy).toHaveBeenCalledWith('budi@kreasinusantara.co.id', 'rahasia123');
    expect(navigateSpy).toHaveBeenCalledWith(['/employee/payslips']);
  });

  it('displays mnk-error-state when credentials fail', async () => {
    const { fixture } = setup({
      errorMessage: 'Email atau kata sandi tidak cocok.',
    });
    const el = fixture.nativeElement as HTMLElement;

    const emailInput = el.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = el.querySelector('#login-password') as HTMLInputElement;
    emailInput.value = 'salah@kreasinusantara.co.id';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'salah123';
    passwordInput.dispatchEvent(new Event('input'));

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('mnk-error-state')).toBeTruthy();
    expect(el.textContent).toContain('Email atau kata sandi tidak cocok.');
    expect(el.textContent).toContain('Coba Lagi');
  });
});
