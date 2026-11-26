import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Company, Profile } from '../models/database.types';
import { AuthService } from './auth.service';
import { OnboardingService } from './onboarding.service';
import { SupabaseService } from './supabase';

function createMockOnboardingSupabase(options: {
  signUpSession?: { user: { id: string } } | null;
  signUpError?: { message: string } | null;
  rpcError?: { message: string } | null;
  profile?: Profile | null;
  company?: Company | null;
}) {
  const signUpSpy = vi.fn().mockResolvedValue({
    data: {
      user: { id: 'user-owner-1' },
      session: options.signUpSession === undefined ? { user: { id: 'user-owner-1' } } : options.signUpSession,
    },
    error: options.signUpError ?? null,
  });

  const rpcSpy = vi.fn().mockImplementation(async (fnName: string) => {
    if (fnName === 'get_my_company_status') {
      return {
        data: options.company
          ? [
              {
                company_id: options.company.id,
                name: options.company.name,
                status: options.company.status,
                plan: options.company.plan,
              },
            ]
          : [],
        error: null,
      };
    }
    return {
      data: null,
      error: options.rpcError ?? null,
    };
  });

  const resendSpy = vi.fn().mockResolvedValue({ error: null });

  const fromSpy = vi.fn().mockImplementation((table: string) => ({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: table === 'profiles' ? (options.profile ?? null) : (options.company ?? null),
          error: null,
        }),
      }),
    }),
  }));

  return {
    signUpSpy,
    rpcSpy,
    resendSpy,
    client: {
      auth: {
        signUp: signUpSpy,
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
        resend: resendSpy,
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
      rpc: rpcSpy,
      from: fromSpy,
    },
  };
}

describe('OnboardingService', () => {
  const sampleProfile: Profile = {
    id: 'user-owner-1',
    company_id: 'comp-new-1',
    full_name: 'Rina Hartono',
    email: 'rina@kreasinusantara.co.id',
    role: 'company_admin',
    created_at: '2026-11-25T07:00:00Z',
  };

  const sampleCompany: Company = {
    id: 'comp-new-1',
    name: 'PT Kreasi Nusantara Digital',
    industry: 'Teknologi & Layanan Digital',
    address: 'Jl. Sudirman Kav 45',
    logo_url: null,
    plan: 'starter',
    status: 'active',
    max_employees: 15,
    created_at: '2026-11-25T07:00:00Z',
  };

  it('calls signUp with pending_company metadata, executes register_company RPC with p_address, and hydrates context', async () => {
    const mock = createMockOnboardingSupabase({
      profile: sampleProfile,
      company: sampleCompany,
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(OnboardingService);
    const result = await service.registerCompanyOwner({
      fullName: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      password: 'Password123!',
      companyName: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi & Layanan Digital',
      address: 'Jl. Sudirman Kav 45',
    });

    expect(mock.signUpSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'rina@kreasinusantara.co.id',
        options: {
          data: {
            full_name: 'Rina Hartono',
            pending_company: {
              company_name: 'PT Kreasi Nusantara Digital',
              industry: 'Teknologi & Layanan Digital',
              full_name: 'Rina Hartono',
              address: 'Jl. Sudirman Kav 45',
            },
          },
        },
      }),
    );
    expect(mock.rpcSpy).toHaveBeenCalledWith('register_company', {
      p_company_name: 'PT Kreasi Nusantara Digital',
      p_industry: 'Teknologi & Layanan Digital',
      p_full_name: 'Rina Hartono',
      p_address: 'Jl. Sudirman Kav 45',
    });
    expect(result.status).toBe('completed');
    expect(result.profile?.role).toBe('company_admin');
  });

  it('returns email_confirmation_required without calling register_company when signUp has no active session', async () => {
    const mock = createMockOnboardingSupabase({
      signUpSession: null,
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(OnboardingService);
    const result = await service.registerCompanyOwner({
      fullName: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      password: 'Password123!',
      companyName: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi & Layanan Digital',
      address: null,
    });

    expect(mock.signUpSpy).toHaveBeenCalledTimes(1);
    expect(mock.rpcSpy).not.toHaveBeenCalled();
    expect(result.status).toBe('email_confirmation_required');
  });

  it('retries register_company RPC without calling signUp again if session is already active', async () => {
    const mock = createMockOnboardingSupabase({
      rpcError: { message: 'Temporary RPC failure' },
      profile: sampleProfile,
      company: sampleCompany,
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(OnboardingService);
    const authService = TestBed.inject(AuthService);

    const firstAttempt = await service.registerCompanyOwner({
      fullName: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      password: 'Password123!',
      companyName: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi & Layanan Digital',
    });

    expect(firstAttempt.status).toBe('rpc_error');
    expect(authService.session()).toBeTruthy();

    mock.rpcSpy.mockResolvedValueOnce({ data: null, error: null });

    const retryAttempt = await service.registerCompanyOwner({
      fullName: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      password: 'Password123!',
      companyName: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi & Layanan Digital',
    });

    expect(mock.signUpSpy).toHaveBeenCalledTimes(1);
    expect(mock.rpcSpy).toHaveBeenCalledWith('register_company', expect.any(Object));
    expect(retryAttempt.status).toBe('completed');
  });

  it('resends signup confirmation email', async () => {
    const mock = createMockOnboardingSupabase({});
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(OnboardingService);
    const res = await service.resendConfirmationEmail('rina@kreasinusantara.co.id');
    expect(res.errorMessage).toBeNull();
    expect(mock.resendSpy).toHaveBeenCalledWith({
      type: 'signup',
      email: 'rina@kreasinusantara.co.id',
    });
  });
});
