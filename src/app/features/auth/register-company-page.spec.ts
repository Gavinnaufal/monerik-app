import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { OnboardingResult, OnboardingService } from '../../core/services/onboarding.service';
import { RegisterCompanyPageComponent } from './register-company-page';

describe('RegisterCompanyPageComponent', () => {
  function setup(onboardingResult: OnboardingResult) {
    const registerSpy = vi.fn().mockResolvedValue(onboardingResult);
    const resendSpy = vi.fn().mockResolvedValue({ errorMessage: null });

    const mockAuth = {
      initialized: signal(true),
      session: signal(null),
      ensureInitialized: vi.fn().mockResolvedValue(undefined),
    };

    const mockOnboarding = {
      registerCompanyOwner: registerSpy,
      resendConfirmationEmail: resendSpy,
    };

    TestBed.configureTestingModule({
      imports: [RegisterCompanyPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuth },
        { provide: OnboardingService, useValue: mockOnboarding },
      ],
    });

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(RegisterCompanyPageComponent);
    fixture.detectChanges();

    return { fixture, registerSpy, resendSpy, navigateSpy };
  }

  function fillForm(el: HTMLElement) {
    const companyInput = el.querySelector('#reg-company-name') as HTMLInputElement;
    const industrySelect = el.querySelector('#reg-industry') as HTMLSelectElement;
    const addressInput = el.querySelector('#reg-address') as HTMLInputElement;
    const nameInput = el.querySelector('#reg-full-name') as HTMLInputElement;
    const emailInput = el.querySelector('#reg-email') as HTMLInputElement;
    const passInput = el.querySelector('#reg-password') as HTMLInputElement;

    companyInput.value = 'PT Kreasi Nusantara Digital';
    companyInput.dispatchEvent(new Event('input'));

    industrySelect.value = 'Teknologi & Layanan Digital';
    industrySelect.dispatchEvent(new Event('change'));

    addressInput.value = 'Jl. Sudirman Kav 45';
    addressInput.dispatchEvent(new Event('input'));

    nameInput.value = 'Rina Hartono';
    nameInput.dispatchEvent(new Event('input'));

    emailInput.value = 'rina@kreasinusantara.co.id';
    emailInput.dispatchEvent(new Event('input'));

    passInput.value = 'Password123!';
    passInput.dispatchEvent(new Event('input'));
  }

  it('submits onboarding form with address and navigates to /admin/dashboard on completion', async () => {
    const { fixture, registerSpy, navigateSpy } = setup({
      status: 'completed',
      email: 'rina@kreasinusantara.co.id',
      hasActiveSession: true,
      profile: {
        id: 'u1',
        company_id: 'c1',
        full_name: 'Rina Hartono',
        email: 'rina@kreasinusantara.co.id',
        role: 'company_admin',
        created_at: '',
      },
      errorMessage: null,
    });

    const el = fixture.nativeElement as HTMLElement;
    fillForm(el);
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(registerSpy).toHaveBeenCalledWith({
      companyName: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi & Layanan Digital',
      address: 'Jl. Sudirman Kav 45',
      fullName: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      password: 'Password123!',
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/dashboard']);
  });

  it('navigates to /verify-email when email confirmation is required (no active session)', async () => {
    const { fixture, navigateSpy } = setup({
      status: 'email_confirmation_required',
      email: 'rina@kreasinusantara.co.id',
      hasActiveSession: false,
      profile: null,
      errorMessage: null,
    });

    const el = fixture.nativeElement as HTMLElement;
    fillForm(el);
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/verify-email'], {
      queryParams: { email: 'rina@kreasinusantara.co.id' },
    });
  });

  it('renders mnk-error-state with Coba Lagi when RPC fails', async () => {
    const { fixture } = setup({
      status: 'rpc_error',
      email: 'rina@kreasinusantara.co.id',
      hasActiveSession: true,
      profile: null,
      errorMessage: 'Akses ditolak oleh RLS Supabase.',
    });

    const el = fixture.nativeElement as HTMLElement;
    fillForm(el);
    fixture.detectChanges();

    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.querySelector('mnk-error-state')).toBeTruthy();
    expect(el.textContent).toContain('Akses ditolak oleh RLS Supabase.');
    expect(el.textContent).toContain('Coba Lagi');
  });
});
