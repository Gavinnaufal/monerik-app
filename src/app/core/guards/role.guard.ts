import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/database.types';
import { AuthService, isValidUserRole } from '../services/auth.service';

/**
 * Functional role guard factory protecting /admin/*, /employee/*, and /superadmin/*.
 * Waits for Supabase session initialization (F5-safe), redirects unauthenticated users
 * to /login, and redirects mismatched roles back to their own home route without looping.
 */
export function roleGuard(...allowedRoles: UserRole[]): CanActivateFn {
  return async (_route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    await authService.ensureInitialized();

    if (!authService.session()) {
      return router.createUrlTree(['/login'], {
        queryParams: state.url && state.url !== '/login' ? { redirect: state.url } : undefined,
      });
    }

    const profile = await authService.resolveCurrentProfile();
    if (!profile || !isValidUserRole(profile.role)) {
      await authService.signOut();
      return router.createUrlTree(['/login']);
    }

    if (allowedRoles.includes(profile.role)) {
      if (profile.role !== 'superadmin') {
        let activeCompany = authService.company?.() ?? null;
        if (
          !activeCompany &&
          profile.company_id &&
          typeof authService.refreshCompanyStatus === 'function'
        ) {
          activeCompany = await authService.refreshCompanyStatus();
        }
        if (activeCompany?.status === 'suspended') {
          return router.createUrlTree(['/account-suspended']);
        }
      }
      return true;
    }

    const targetHome = authService.getHomeRouteByRole(profile.role);
    if (state.url === targetHome || state.url.startsWith(`${targetHome}?`)) {
      return false;
    }

    return router.createUrlTree([targetHome]);
  };
}
