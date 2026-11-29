import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { Company, MyCompanyStatus, Profile } from '../models/database.types';
import { AuthService, resolveAuthProfileForPage } from './auth.service';
import { LayoutContextService } from './layout-context.service';
import { SupabaseService } from './supabase';

function createMockSupabase(options: {
  session?: { user: { id: string; user_metadata?: Record<string, unknown> } } | null;
  profile?: Profile | null;
  profileError?: { message: string } | null;
  profileSequence?: (Profile | null)[];
  company?: Company | null;
  companyStatusRpc?: MyCompanyStatus[] | null;
  signInSession?: { user: { id: string; user_metadata?: Record<string, unknown> } } | null;
  rpcRegisterError?: { message: string } | null;
  delayMs?: number;
}) {
  let profileCall = 0;
  let authChangeCallback: ((event: string, session: unknown) => void) | null = null;

  const maybeSingleSpy = vi.fn().mockImplementation(async () => {
    if (options.profileError) {
      return { data: null, error: options.profileError };
    }
    if (options.profileSequence) {
      const next = options.profileSequence[Math.min(profileCall, options.profileSequence.length - 1)];
      profileCall += 1;
      return { data: next, error: null };
    }
    return { data: options.profile ?? null, error: null };
  });

  const selectSpy = vi.fn().mockImplementation(() => ({
    eq: vi.fn().mockReturnValue({
      maybeSingle: maybeSingleSpy,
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
  const fromSpy = vi.fn().mockReturnValue({
    select: selectSpy,
  });

  return {
    selectSpy,
    maybeSingleSpy,
    fromSpy,
    getSessionSpy,
    rpcSpy,
    signOutSpy,
    emitAuthState: (event: string, session: unknown) => authChangeCallback?.(event, session),
    client: {
      auth: {
        getSession: getSessionSpy,
        onAuthStateChange: vi.fn().mockImplementation((cb: (event: string, session: unknown) => void) => {
          authChangeCallback = cb;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
        signOut: signOutSpy,
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { session: options.signInSession ?? null },
          error: null,
        }),
      },
      from: fromSpy,
      rpc: rpcSpy,
    },
  };
}

describe('AuthService', () => {
  it('deduplicates concurrent ensureInitialized calls and uses expanded get_my_company_status RPC without querying companies table', async () => {
    const profile: Profile = {
      id: 'user-1',
      company_id: 'comp-1',
      full_name: 'Rina Hartono',
      email: 'rina@monerik.id',
      role: 'company_admin',
      created_at: '2026-11-01T00:00:00Z',
    };
    const mock = createMockSupabase({
      session: { user: { id: 'user-1' } },
      profile,
      companyStatusRpc: [
        {
          company_id: 'comp-1',
          name: 'PT Kreasi Nusantara Digital',
          status: 'active',
          plan: 'starter',
          max_employees: 15,
          industry: 'Teknologi Finansial',
          address: 'Jl. Sudirman 45',
          logo_url: 'https://cdn.example/logo.png',
        },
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
    expect(mock.fromSpy).toHaveBeenCalledTimes(1);
    expect(mock.fromSpy).toHaveBeenCalledWith('profiles');
    expect(mock.fromSpy).not.toHaveBeenCalledWith('companies');
    expect(service.profile()?.role).toBe('company_admin');
    expect(service.company()?.plan).toBe('starter');
    expect(service.company()?.industry).toBe('Teknologi Finansial');
    expect(service.company()?.address).toBe('Jl. Sudirman 45');
    expect(service.initialized()).toBe(true);
  });

  it('deduplicates concurrent profile fetches and ignores duplicate INITIAL_SESSION from onAuthStateChange', async () => {
    const profile: Profile = {
      id: 'user-1',
      company_id: 'comp-1',
      full_name: 'Rina Hartono',
      email: 'rina@monerik.id',
      role: 'company_admin',
      created_at: '2026-11-01T00:00:00Z',
    };
    const mock = createMockSupabase({
      session: { user: { id: 'user-1' } },
      profile,
      companyStatusRpc: [
        { company_id: 'comp-1', name: 'PT Kreasi Nusantara Digital', status: 'active', plan: 'starter' },
      ],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await service.ensureInitialized();
    mock.emitAuthState('INITIAL_SESSION', { user: { id: 'user-1' } });
    await new Promise((r) => setTimeout(r, 10));

    expect(mock.maybeSingleSpy).toHaveBeenCalledTimes(1);
  });

  it('preserves valid profile for same user on transient query error and resets only on SIGNED_OUT', async () => {
    const profile: Profile = {
      id: 'user-1',
      company_id: 'comp-1',
      full_name: 'Budi Santoso',
      email: 'budi@pt.co.id',
      role: 'employee',
      created_at: '2026-11-01T00:00:00Z',
    };
    const mock = createMockSupabase({
      session: { user: { id: 'user-1' } },
      profile,
      companyStatusRpc: [
        { company_id: 'comp-1', name: 'PT Demo', status: 'active', plan: 'starter' },
      ],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await service.ensureInitialized();
    expect(service.profile()?.id).toBe('user-1');

    mock.maybeSingleSpy.mockResolvedValueOnce({ data: null, error: { message: 'Temporary timeout' } });
    await service.refreshAuthenticatedContext({ user: { id: 'user-1' } } as never);
    expect(service.profile()?.id).toBe('user-1');
    expect(service.company()?.id).toBe('comp-1');

    mock.emitAuthState('SIGNED_OUT', null);
    expect(service.profile()).toBeNull();
    expect(service.company()).toBeNull();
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

  it('resolveAuthProfileForPage times out when session verification hangs and rejects stale mismatched profile', async () => {
    const mock = createMockSupabase({});
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const hangingAuth = {
      profile: (() => null) as unknown as AuthService['profile'],
      session: (() => null) as unknown as AuthService['session'],
      resolveCurrentProfile: () => new Promise<Profile | null>(() => undefined),
    };

    await expect(resolveAuthProfileForPage(hangingAuth, 20)).rejects.toThrow('Waktu verifikasi sesi habis');

    const refreshedProfile: Profile = {
      id: 'emp-2',
      company_id: 'comp-1',
      full_name: 'Karyawan Baru',
      email: 'emp2@pt.co.id',
      role: 'employee',
      created_at: '',
    };
    const staleProfile: Profile = { ...refreshedProfile, id: 'admin-1', role: 'company_admin' };
    const resolveSpy = vi.fn().mockResolvedValue(refreshedProfile);
    const mismatchedAuth = {
      profile: (() => staleProfile) as unknown as AuthService['profile'],
      session: (() => ({ user: { id: 'emp-2' } })) as unknown as AuthService['session'],
      resolveCurrentProfile: resolveSpy,
    };

    const resolved = await resolveAuthProfileForPage(mismatchedAuth, 100);
    expect(resolveSpy).toHaveBeenCalledTimes(1);
    expect(resolved?.id).toBe('emp-2');
  });

  it('resets state, clears caches and LayoutContext, and redirects on cross-tab SIGNED_IN user change', async () => {
    const adminProfile: Profile = {
      id: 'admin-1',
      company_id: 'comp-1',
      full_name: 'Admin Satu',
      email: 'admin@pt.co.id',
      role: 'company_admin',
      created_at: '',
    };
    const employeeProfile: Profile = {
      id: 'emp-2',
      company_id: 'comp-1',
      full_name: 'Karyawan Dua',
      email: 'emp@pt.co.id',
      role: 'employee',
      created_at: '',
    };

    const mock = createMockSupabase({
      session: { user: { id: 'admin-1' } },
      profileSequence: [adminProfile, employeeProfile],
      companyStatusRpc: [
        { company_id: 'comp-1', name: 'PT Satu', status: 'active', plan: 'starter' },
      ],
    });
    const navigateSpy = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        { provide: SupabaseService, useValue: { client: mock.client } },
        { provide: Router, useValue: { url: '/admin/employees', navigate: navigateSpy } },
      ],
    });

    const service = TestBed.inject(AuthService);
    const layoutContext = TestBed.inject(LayoutContextService);
    const signOutHookSpy = vi.fn();
    service.onSignOut(signOutHookSpy);

    await service.ensureInitialized();
    layoutContext.activeEmployeeCount.set(9);
    expect(service.profile()?.id).toBe('admin-1');

    // Simulate Tab 2 signing in as Employee
    mock.emitAuthState('SIGNED_IN', { user: { id: 'emp-2' } });
    expect(service.profile()).toBeNull();
    expect(layoutContext.activeEmployeeCount()).toBe(0);
    expect(signOutHookSpy).toHaveBeenCalledTimes(1);

    await new Promise((r) => setTimeout(r, 25));
    expect(service.profile()?.id).toBe('emp-2');
    expect(navigateSpy).toHaveBeenCalledWith(['/employee/payslips']);
  });
});
