import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, RouterStateSnapshot, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { Profile, UserRole } from '../models/database.types';
import { AuthService } from '../services/auth.service';
import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = { url: '/login' } as RouterStateSnapshot;

  function setup(sessionValue: unknown, profileValue: Profile | null) {
    const signOutSpy = vi.fn().mockResolvedValue(undefined);
    const mockAuth = {
      session: signal(sessionValue),
      ensureInitialized: vi.fn().mockResolvedValue(undefined),
      resolveCurrentProfile: vi.fn().mockResolvedValue(profileValue),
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

    return { signOutSpy };
  }

  it('allows access to /login when there is no active session', async () => {
    setup(null, null);
    const result = await TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });

  it('redirects authenticated company_admin to /admin/dashboard', async () => {
    setup({ user: { id: '1' } }, {
      id: '1',
      company_id: 'c1',
      full_name: 'Admin',
      email: 'a@b.co',
      role: 'company_admin',
      created_at: '',
    });

    const result = await TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect(result instanceof UrlTree).toBe(true);
    expect((result as UrlTree).toString()).toBe('/admin/dashboard');
  });

  it('redirects authenticated employee to /employee/payslips', async () => {
    setup({ user: { id: '2' } }, {
      id: '2',
      company_id: 'c1',
      full_name: 'Emp',
      email: 'e@b.co',
      role: 'employee',
      created_at: '',
    });

    const result = await TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect((result as UrlTree).toString()).toBe('/employee/payslips');
  });

  it('redirects authenticated superadmin to /superadmin/dashboard', async () => {
    setup({ user: { id: '3' } }, {
      id: '3',
      company_id: null,
      full_name: 'Super',
      email: 's@b.co',
      role: 'superadmin',
      created_at: '',
    });

    const result = await TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect((result as UrlTree).toString()).toBe('/superadmin/dashboard');
  });

  it('signs out and allows /login when session has no valid profile (loop prevention)', async () => {
    const { signOutSpy } = setup({ user: { id: 'broken' } }, null);
    const result = await TestBed.runInInjectionContext(() => guestGuard(dummyRoute, dummyState));
    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(result).toBe(true);
  });
});
