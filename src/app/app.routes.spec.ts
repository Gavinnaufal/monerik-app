import { routes } from './app.routes';
import { guestGuard } from './core/guards/guest.guard';

describe('app.routes configuration', () => {
  it('attaches guestGuard to /login and /register-company under PublicLayout', () => {
    const publicRoute = routes.find((r) => r.path === '');
    expect(publicRoute).toBeTruthy();

    const loginRoute = publicRoute?.children?.find((c) => c.path === 'login');
    const registerRoute = publicRoute?.children?.find((c) => c.path === 'register-company');
    const verifyEmailRoute = publicRoute?.children?.find((c) => c.path === 'verify-email');
    const serverErrorRoute = publicRoute?.children?.find((c) => c.path === '500');

    expect(loginRoute?.canActivate).toContain(guestGuard);
    expect(registerRoute?.canActivate).toContain(guestGuard);
    expect(verifyEmailRoute?.canActivate).toContain(guestGuard);
    expect(serverErrorRoute).toBeTruthy();
    expect(publicRoute?.children?.map((c) => c.path)).toEqual(
      expect.arrayContaining(['offline', 'session-expired', 'maintenance']),
    );
  });

  it('protects /admin, /superadmin, and /employee route groups with roleGuard', () => {
    const adminRoute = routes.find((r) => r.path === 'admin');
    const superadminRoute = routes.find((r) => r.path === 'superadmin');
    const employeeRoute = routes.find((r) => r.path === 'employee');

    expect(adminRoute?.canActivate?.length).toBe(1);
    expect(adminRoute?.children?.map((c) => c.path)).toEqual(
      expect.arrayContaining([
        'dashboard',
        'employees',
        'payroll',
        'reimbursements',
        'audit-logs',
        'settings',
      ]),
    );

    expect(superadminRoute?.canActivate?.length).toBe(1);
    expect(superadminRoute?.children?.map((c) => c.path)).toEqual(
      expect.arrayContaining(['dashboard', 'tenants']),
    );

    expect(employeeRoute?.canActivate?.length).toBe(1);
    expect(employeeRoute?.children?.map((c) => c.path)).toEqual(
      expect.arrayContaining(['payslips', 'reimbursements', 'profile']),
    );
  });

  it('defines wildcard ** 404 route at the end', () => {
    const lastRoute = routes[routes.length - 1];
    expect(lastRoute.path).toBe('**');
  });
});
