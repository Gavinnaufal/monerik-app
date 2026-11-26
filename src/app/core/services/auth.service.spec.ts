import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Company, MyCompanyStatus, Profile } from '../models/database.types';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase';

function createMockSupabase(options: {
  session?: { user: { id: string; user_metadata?: Record<string, unknown> } } | null;
  profile?: Profile | null;
  profileSequence?: (Profile | null)[];
  company?: Company | null;
  companyStatusRpc?: MyCompanyStatus[] | null;
  signInSession?: { user: { id: string; user_metadata?: Record<string, unknown> } } | null;
  rpcRegisterError?: { message: string } | null;
  delayMs?: number;
}) {
  let profileCall = 0;
  const selectSpy = vi.fn().mockImplementation((columns: string) => ({
    eq: vi.fn().mockReturnValue({
      maybeSingle: vi.fn().mockImplementation(async () => {
        if (columns.includes('max_employees')) {
          return { data: options.company ?? null, error: null };
        }
        if (options.profileSequence) {
          const next = options.profileSequence[Math.min(profileCall, options.profileSequence.length - 1)];
          profileCall += 1;
          return { data: next, error: null };
        }
        return { data: options.profile ?? null, error: null };
      }),
    }),
  }));

  const getSessionSpy = vi.fn().mockImplementation(async () => {
    if (options.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.delayMs));
    }
    return { data: { session: options.session ?? null }, error: null };
  });

  const rpcSpy = vi.fn().mockImplementation(async (fnName: string) => {
    if (fnName === 'get_my_company_status') {
      return { data: options.companyStatusRpc ?? [], error: null };
    }
    if (fnName === 'register_company') {
      return { data: 'comp-new-1', error: options.rpcRegisterError ?? null };
    }
    return { data: null, error: null };
  });

  const signOutSpy = vi.fn().mockResolvedValue({ error: null });

  return {
    selectSpy,
    getSessionSpy,
    rpcSpy,
    signOutSpy,
    client: {
      auth: {
        getSession: getSessionSpy,
        onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
        signOut: signOutSpy,
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { session: options.signInSession ?? null },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue({
        select: selectSpy,
      }),
      rpc: rpcSpy,
    },
  };
}

describe('AuthService', () => {
  it('deduplicates concurrent ensureInitialized calls and uses get_my_company_status RPC', async () => {
    const profile: Profile = {
      id: 'user-1',
      company_id: 'comp-1',
      full_name: 'Rina Hartono',
      email: 'rina@monerik.id',
      role: 'company_admin',
      created_at: '2026-11-01T00:00:00Z',
    };
    const company: Company = {
      id: 'comp-1',
      name: 'PT Kreasi Nusantara Digital',
      industry: 'Teknologi Finansial',
      address: 'Jl. Sudirman 45',
      logo_url: null,
      plan: 'starter',
      status: 'active',
      max_employees: 15,
      created_at: '2026-11-01T00:00:00Z',
    };
    const mock = createMockSupabase({
      session: { user: { id: 'user-1' } },
      profile,
      company,
      companyStatusRpc: [
        { company_id: 'comp-1', name: 'PT Kreasi Nusantara Digital', status: 'active', plan: 'starter' },
      ],
      delayMs: 25,
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await Promise.all([service.ensureInitialized(), service.ensureInitialized()]);

    expect(mock.getSessionSpy).toHaveBeenCalledTimes(1);
    expect(mock.rpcSpy).toHaveBeenCalledWith('get_my_company_status');
    expect(service.profile()?.role).toBe('company_admin');
    expect(service.company()?.plan).toBe('starter');
    expect(service.initialized()).toBe(true);
  });

  it('reads suspended status via get_my_company_status RPC even when companies table returns null', async () => {
    const profile: Profile = {
      id: 'user-susp',
      company_id: 'comp-susp',
      full_name: 'Admin Suspended',
      email: 'susp@pt.co.id',
      role: 'company_admin',
      created_at: '2026-11-01T00:00:00Z',
    };
    const mock = createMockSupabase({
      session: { user: { id: 'user-susp' } },
      profile,
      company: null,
      companyStatusRpc: [
        { company_id: 'comp-susp', name: 'PT Ditangguhkan', status: 'suspended', plan: 'starter' },
      ],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await service.ensureInitialized();

    expect(service.company()?.status).toBe('suspended');
    expect(service.company()?.name).toBe('PT Ditangguhkan');
  });

  it('auto-completes register_company on first login when pending_company user_metadata exists', async () => {
    const createdProfile: Profile = {
      id: 'owner-1',
      company_id: 'comp-new-1',
      full_name: 'Rina Hartono',
      email: 'rina@kreasinusantara.co.id',
      role: 'company_admin',
      created_at: '',
    };
    const mock = createMockSupabase({
      signInSession: {
        user: {
          id: 'owner-1',
          user_metadata: {
            pending_company: {
              company_name: 'PT Kreasi Nusantara Digital',
              industry: 'Teknologi',
              full_name: 'Rina Hartono',
              address: 'Jakarta Selatan',
            },
          },
        },
      },
      profileSequence: [null, createdProfile],
      companyStatusRpc: [
        { company_id: 'comp-new-1', name: 'PT Kreasi Nusantara Digital', status: 'active', plan: 'starter' },
      ],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    const res = await service.signInWithPassword('rina@kreasinusantara.co.id', 'Password123!');

    expect(mock.rpcSpy).toHaveBeenCalledWith('register_company', {
      p_company_name: 'PT Kreasi Nusantara Digital',
      p_industry: 'Teknologi',
      p_full_name: 'Rina Hartono',
      p_address: 'Jakarta Selatan',
    });
    expect(res.errorMessage).toBeNull();
    expect(res.profile?.role).toBe('company_admin');
  });

  it('signs out with clear message when profile is missing and no pending_company metadata exists', async () => {
    const mock = createMockSupabase({
      signInSession: { user: { id: 'orphan-1', user_metadata: {} } },
      profile: null,
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    const res = await service.signInWithPassword('orphan@pt.co.id', 'Password123!');

    expect(mock.signOutSpy).toHaveBeenCalledTimes(1);
    expect(res.profile).toBeNull();
    expect(res.errorMessage).toContain('Profil akun belum ditemukan');
  });

  it('maps each UserRole to its canonical home route', () => {
    const mock = createMockSupabase({});
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    expect(service.getHomeRouteByRole('company_admin')).toBe('/admin/dashboard');
    expect(service.getHomeRouteByRole('employee')).toBe('/employee/payslips');
    expect(service.getHomeRouteByRole('superadmin')).toBe('/superadmin/dashboard');
  });
});
