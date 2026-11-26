import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { Profile, UserRole } from '../models/database.types';
import { AuthService } from '../services/auth.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;

  function setup(options: {
    session: unknown;
    profile: Profile | null;
    companyStatus?: 'active' | 'suspended';
    refreshCompanyStatusValue?: {
      id: string;
      name: string;
      status: 'active' | 'suspended';
      plan: 'starter' | 'pro' | 'enterprise';
    } | null;
    initDelayMs?: number;
  }) {
    const sessionSig = signal<unknown>(null);
    const signOutSpy = vi.fn().mockImplementation(async () => {
      sessionSig.set(null);
    });
    const refreshCompanyStatusSpy = vi
      .fn()
      .mockResolvedValue(options.refreshCompanyStatusValue ?? null);

    const mockAuth = {
      session: sessionSig,
      company: signal(
        options.companyStatus
          ? {
              id: 'c1',
              name: 'PT Demo',
              industry: null,
              address: null,
              logo_url: null,
              plan: 'starter',
              status: options.companyStatus,
              max_employees: 15,
              created_at: '',
            }
          : null,
      ),
      ensureInitialized: vi.fn().mockImplementation(async () => {
        if (options.initDelayMs) {
          await new Promise((r) => setTimeout(r, options.initDelayMs));
        }
        sessionSig.set(options.session);
      }),
      resolveCurrentProfile: vi.fn().mockResolvedValue(options.profile),
      refreshCompanyStatus: refreshCompanyStatusSpy,
      signOut: signOutSpy,
      getHomeRouteByRole: (role: UserRole) =>
        role === 'company_admin'
          ? '/admin/dashboard'
          : role === 'employee'
            ? '/employee/payslips'
            : '/superadmin/dashboard',
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuth }],
    });

    return { signOutSpy, refreshCompanyStatusSpy };
  }

  it('redirects unauthenticated users to /login with redirect query param', async () => {
    setup({ session: null, profile: null });
    const guard = roleGuard('company_admin');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/admin/payroll' } as RouterStateSnapshot),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/login?redirect=%2Fadmin%2Fpayroll');
  });

  it('waits for async session initialization (F5 refresh) before granting access', async () => {
    setup({
      session: { user: { id: '1' } },
      profile: {
        id: '1',
        company_id: 'c1',
        full_name: 'Admin',
        email: 'a@b.co',
        role: 'company_admin',
        created_at: '',
      },
      initDelayMs: 25,
    });

    const guard = roleGuard('company_admin');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/admin/payroll' } as RouterStateSnapshot),
    );
    expect(result).toBe(true);
  });

  it('redirects employee attempting /admin/dashboard back to /employee/payslips', async () => {
    setup({
      session: { user: { id: '2' } },
      profile: {
        id: '2',
        company_id: 'c1',
        full_name: 'Emp',
        email: 'e@b.co',
        role: 'employee',
        created_at: '',
      },
    });

    const guard = roleGuard('company_admin');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/admin/dashboard' } as RouterStateSnapshot),
    );
    expect((result as UrlTree).toString()).toBe('/employee/payslips');
  });

  it('redirects company_admin attempting /superadmin/tenants back to /admin/dashboard', async () => {
    setup({
      session: { user: { id: '1' } },
      profile: {
        id: '1',
        company_id: 'c1',
        full_name: 'Admin',
        email: 'a@b.co',
        role: 'company_admin',
        created_at: '',
      },
    });

    const guard = roleGuard('superadmin');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/superadmin/tenants' } as RouterStateSnapshot),
    );
    expect((result as UrlTree).toString()).toBe('/admin/dashboard');
  });

  it('signs out and redirects to /login when profile is missing', async () => {
    const { signOutSpy } = setup({
      session: { user: { id: 'missing' } },
      profile: null,
    });

    const guard = roleGuard('employee');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/employee/payslips' } as RouterStateSnapshot),
    );
    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect((result as UrlTree).toString()).toBe('/login');
  });

  it('redirects company_admin or employee of a suspended company to /account-suspended', async () => {
    setup({
      session: { user: { id: '1' } },
      companyStatus: 'suspended',
      profile: {
        id: '1',
        company_id: 'c1',
        full_name: 'Admin',
        email: 'a@b.co',
        role: 'company_admin',
        created_at: '',
      },
    });

    const guard = roleGuard('company_admin');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/admin/dashboard' } as RouterStateSnapshot),
    );
    expect((result as UrlTree).toString()).toBe('/account-suspended');
  });

  it('refreshes company status via get_my_company_status when company signal is empty and redirects if suspended', async () => {
    const { refreshCompanyStatusSpy } = setup({
      session: { user: { id: '2' } },
      refreshCompanyStatusValue: {
        id: 'c1',
        name: 'PT Demo',
        status: 'suspended',
        plan: 'starter',
      },
      profile: {
        id: '2',
        company_id: 'c1',
        full_name: 'Emp',
        email: 'e@b.co',
        role: 'employee',
        created_at: '',
      },
    });

    const guard = roleGuard('employee');
    const result = await TestBed.runInInjectionContext(() =>
      guard(dummyRoute, { url: '/employee/payslips' } as RouterStateSnapshot),
    );
    expect(refreshCompanyStatusSpy).toHaveBeenCalledTimes(1);
    expect((result as UrlTree).toString()).toBe('/account-suspended');
  });
});
