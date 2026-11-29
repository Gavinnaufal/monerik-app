import { Routes } from '@angular/router';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/public/landing-page').then((m) => m.PublicLandingPageComponent),
      },
      {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/login-page').then((m) => m.LoginPageComponent),
      },
      {
        path: 'register-company',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/register-company-page').then(
            (m) => m.RegisterCompanyPageComponent,
          ),
      },
      {
        path: 'forgot-password',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/forgot-password-page').then(
            (m) => m.ForgotPasswordPageComponent,
          ),
      },
      {
        path: 'verify-email',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/verify-email-page').then((m) => m.VerifyEmailPageComponent),
      },
      {
        path: 'account-suspended',
        loadComponent: () =>
          import('./features/system/account-suspended-page').then(
            (m) => m.AccountSuspendedPageComponent,
          ),
      },
      {
        path: '403',
        loadComponent: () =>
          import('./features/system/forbidden-page').then((m) => m.ForbiddenPageComponent),
      },
      {
        path: '500',
        loadComponent: () =>
          import('./features/system/server-error-page').then((m) => m.ServerErrorPageComponent),
      },
      {
        path: 'offline',
        loadComponent: () =>
          import('./features/system/offline-page').then((m) => m.OfflinePageComponent),
      },
      {
        path: 'session-expired',
        loadComponent: () =>
          import('./features/system/session-expired-page').then(
            (m) => m.SessionExpiredPageComponent,
          ),
      },
      {
        path: 'maintenance',
        loadComponent: () =>
          import('./features/system/maintenance-page').then((m) => m.MaintenancePageComponent),
      },
    ],
  },
  {
    path: 'admin',
    canActivate: [roleGuard('company_admin')],
    loadComponent: () =>
      import('./layouts/app-shell-layout/app-shell-layout').then((m) => m.AppShellLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/admin/admin-dashboard-page').then(
            (m) => m.AdminDashboardPageComponent,
          ),
      },
      {
        path: 'employees',
        loadComponent: () =>
          import('./features/admin/admin-employees-page').then(
            (m) => m.AdminEmployeesPageComponent,
          ),
      },
      {
        path: 'payroll',
        loadComponent: () =>
          import('./features/admin/admin-payroll-page').then(
            (m) => m.AdminPayrollPageComponent,
          ),
      },
      {
        path: 'reimbursements',
        loadComponent: () =>
          import('./features/admin/admin-reimbursements-page').then(
            (m) => m.AdminReimbursementsPageComponent,
          ),
      },
      {
        path: 'audit-logs',
        loadComponent: () =>
          import('./features/admin/admin-audit-logs-page').then(
            (m) => m.AdminAuditLogsPageComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/admin/admin-settings-page').then(
            (m) => m.AdminSettingsPageComponent,
          ),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/system/not-found-page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
  {
    path: 'superadmin',
    canActivate: [roleGuard('superadmin')],
    loadComponent: () =>
      import('./layouts/app-shell-layout/app-shell-layout').then((m) => m.AppShellLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/superadmin/superadmin-dashboard-page').then(
            (m) => m.SuperadminDashboardPageComponent,
          ),
      },
      {
        path: 'tenants',
        loadComponent: () =>
          import('./features/superadmin/superadmin-tenants-page').then(
            (m) => m.SuperadminTenantsPageComponent,
          ),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/system/not-found-page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
  {
    path: 'employee',
    canActivate: [roleGuard('employee')],
    loadComponent: () =>
      import('./layouts/employee-portal-layout/employee-portal-layout').then(
        (m) => m.EmployeePortalLayoutComponent,
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'payslips' },
      {
        path: 'payslips',
        loadComponent: () =>
          import('./features/employee/employee-payslips-page').then(
            (m) => m.EmployeePayslipsPageComponent,
          ),
      },
      {
        path: 'reimbursements',
        loadComponent: () =>
          import('./features/employee/employee-reimbursements-page').then(
            (m) => m.EmployeeReimbursementsPageComponent,
          ),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/employee/employee-profile-page').then(
            (m) => m.EmployeeProfilePageComponent,
          ),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/system/not-found-page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/system/not-found-page').then((m) => m.NotFoundPageComponent),
      },
    ],
  },
];
