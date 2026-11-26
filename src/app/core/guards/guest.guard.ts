import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, isValidUserRole } from '../services/auth.service';

/**
 * Functional guard for guest-only routes (/login, /register-company).
 * Redirects authenticated users to their role-specific home page,
 * while preventing infinite redirect loops when a session lacks a valid profile row.
 */
export const guestGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  await authService.ensureInitialized();

  if (!authService.session()) {
    return true;
  }

  const profile = await authService.resolveCurrentProfile();
  if (!profile || !isValidUserRole(profile.role)) {
    // Clear broken/incomplete session so /login remains accessible without looping.
    await authService.signOut();
    return true;
  }

  return router.createUrlTree([authService.getHomeRouteByRole(profile.role)]);
};
