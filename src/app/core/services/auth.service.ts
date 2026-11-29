import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session, User } from '@supabase/supabase-js';
import {
  Company,
  MyCompanyStatus,
  PendingCompanyMetadata,
  Profile,
  UserRole,
} from '../models/database.types';
import { LayoutContextService } from './layout-context.service';
import { SupabaseService } from './supabase';

const VALID_ROLES: readonly UserRole[] = ['company_admin', 'employee', 'superadmin'];

export function isValidUserRole(role: unknown): role is UserRole {
  return typeof role === 'string' && VALID_ROLES.includes(role as UserRole);
}

export const AUTH_RESOLVE_TIMEOUT_MS = 10_000;

export interface AuthSignInResult {
  profile: Profile | null;
  errorMessage: string | null;
}

export interface ProfileReloadTracker {
  markInit(initialProfileId: string | null): void;
  markLoaded(profileId: string | null): void;
}

/**
 * Returns the cached profile synchronously only when it matches the active session user
 * (prevents using stale cross-user profile data).
 */
export function getMatchedProfileSnapshot(
  authService: Pick<AuthService, 'profile'> & Partial<Pick<AuthService, 'session'>>,
): Profile | null {
  const existing = authService.profile();
  if (!existing) {
    return null;
  }

  const sessionUserId =
    typeof authService.session === 'function' ? authService.session()?.user?.id ?? null : null;

  if (sessionUserId && existing.id !== sessionUserId) {
    return null;
  }

  return existing;
}

/**
 * Shared page-level helper: verifies that cached `profile()` matches `session()?.user.id`,
 * waits for auth initialization / profile reload if needed, and times out cleanly so
 * pages never hang indefinitely on skeleton loading.
 */
export async function resolveAuthProfileForPage(
  authService: Pick<AuthService, 'profile'> &
    Partial<Pick<AuthService, 'session' | 'ensureInitialized' | 'resolveCurrentProfile'>>,
  timeoutMs = AUTH_RESOLVE_TIMEOUT_MS,
): Promise<Profile | null> {
  const matched = getMatchedProfileSnapshot(authService);
  if (matched) {
    return matched;
  }

  const resolvePromise = (async (): Promise<Profile | null> => {
    if (typeof authService.resolveCurrentProfile === 'function') {
      return authService.resolveCurrentProfile();
    }

    if (typeof authService.ensureInitialized === 'function') {
      await authService.ensureInitialized();
    }

    return getMatchedProfileSnapshot(authService) ?? authService.profile();
  })();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Waktu verifikasi sesi habis. Klik Coba Lagi untuk memuat ulang.'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([resolvePromise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Registers an Angular signal effect that reloads page data when `profile()?.id`
 * becomes available or switches to a different user, without double-loading on initial open.
 */
export function createProfileReloadTracker(
  authService: Pick<AuthService, 'profile'> | null | undefined,
  onProfileReadyOrChanged: () => void,
): ProfileReloadTracker {
  let initialized = false;
  let lastProfileId: string | null = null;

  effect(() => {
    const nextId = authService?.profile()?.id ?? null;
    if (!initialized) {
      return;
    }
    if (nextId && nextId !== lastProfileId) {
      lastProfileId = nextId;
      onProfileReadyOrChanged();
    }
  });

  return {
    markInit(initialProfileId: string | null): void {
      initialized = true;
      lastProfileId = initialProfileId;
    },
    markLoaded(profileId: string | null): void {
      lastProfileId = profileId;
    },
  };
}

/**
 * Manages Supabase Auth session hydration, expanded `get_my_company_status()` lookup,
 * pending-company onboarding completion after email verification, and role-based routing.
 * Uses only SUPABASE_URL and SUPABASE_ANON_KEY.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly router = inject(Router, { optional: true });

  private initPromise: Promise<void> | null = null;
  private authListenerRegistered = false;
  private bootstrapping = false;
  private inFlightProfile: { userId: string; promise: Promise<Profile | null> } | null = null;
  private readonly signOutListeners = new Set<() => void>();

  readonly initialized = signal(false);
  readonly session = signal<Session | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly company = signal<Company | null>(null);

  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly currentRole = computed<UserRole | null>(() => this.profile()?.role ?? null);

  onSignOut(listener: () => void): () => void {
    this.signOutListeners.add(listener);
    return () => this.signOutListeners.delete(listener);
  }

  private notifySignOut(): void {
    for (const listener of this.signOutListeners) {
      listener();
    }
  }

  ensureInitialized(): Promise<void> {
    if (this.initialized()) {
      return Promise.resolve();
    }

    if (!this.initPromise) {
      this.initPromise = this.bootstrapSession().finally(() => {
        this.initialized.set(true);
      });
    }

    return this.initPromise;
  }

  async resolveCurrentProfile(): Promise<Profile | null> {
    await this.ensureInitialized();

    const activeSession = this.session();
    if (!activeSession?.user) {
      this.profile.set(null);
      return null;
    }

    const cached = this.profile();
    if (cached && cached.id === activeSession.user.id) {
      return cached;
    }

    return this.fetchProfileByUserId(activeSession.user.id, activeSession.user);
  }

  async signInWithPassword(email: string, password: string): Promise<AuthSignInResult> {
    try {
      const { data, error } = await this.supabase.client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.session?.user) {
        return {
          profile: null,
          errorMessage: this.translateAuthError(error?.message),
        };
      }

      const prevProfileId = this.profile()?.id ?? null;
      if (prevProfileId && prevProfileId !== data.session.user.id) {
        this.resetWorkspaceState(false);
      }

      let userProfile = await this.refreshAuthenticatedContext(data.session);
      if (!userProfile) {
        const pendingError = await this.tryRegisterPendingCompany(data.session.user);
        if (pendingError === null) {
          userProfile = await this.refreshAuthenticatedContext(data.session);
        } else {
          await this.signOut();
          return {
            profile: null,
            errorMessage: pendingError,
          };
        }
      }

      if (!userProfile) {
        await this.signOut();
        return {
          profile: null,
          errorMessage:
            'Profil akun belum ditemukan atau belum ditautkan oleh Company Admin di tabel profiles.',
        };
      }

      return { profile: userProfile, errorMessage: null };
    } catch {
      return {
        profile: null,
        errorMessage: 'Tidak dapat terhubung ke server autentikasi Supabase. Silakan coba lagi.',
      };
    }
  }

  /**
   * Refreshes signals from an active Supabase session (e.g., right after login or register_company RPC).
   */
  async refreshAuthenticatedContext(sessionOverride?: Session | null): Promise<Profile | null> {
    const activeSession = sessionOverride ?? this.session();
    if (!activeSession?.user) {
      this.session.set(null);
      this.profile.set(null);
      this.company.set(null);
      return null;
    }

    this.session.set(activeSession);
    this.initialized.set(true);
    return this.fetchProfileByUserId(activeSession.user.id, activeSession.user);
  }

  async refreshCompanyStatus(): Promise<Company | null> {
    const profile = this.profile();
    if (profile && !profile.company_id) {
      this.company.set(null);
      return null;
    }
    return this.fetchCompanyStatus(profile?.company_id ?? null);
  }

  async signOut(): Promise<void> {
    try {
      await this.supabase.client.auth.signOut();
    } finally {
      this.resetWorkspaceState(true);
    }
  }

  private resetWorkspaceState(clearSession: boolean): void {
    this.inFlightProfile = null;
    if (clearSession) {
      this.session.set(null);
    }
    this.profile.set(null);
    this.company.set(null);
    this.layoutContext.resetContext();
    this.notifySignOut();
  }

  private isPublicRoute(url: string): boolean {
    if (!url || url === '/') return true;
    return (
      url.startsWith('/login') ||
      url.startsWith('/register-company') ||
      url.startsWith('/forgot-password') ||
      url.startsWith('/verify-email') ||
      url.startsWith('/account-suspended') ||
      url.startsWith('/403') ||
      url.startsWith('/500')
    );
  }

  private async handleCrossTabUserSwitch(nextUser: User): Promise<void> {
    if (this.session()?.user?.id !== nextUser.id) {
      return;
    }

    const nextProfile = await this.fetchProfileByUserId(nextUser.id, nextUser);
    if (!nextProfile) {
      await this.signOut();
      void this.router?.navigate(['/login']);
      return;
    }

    const homeRoute = this.getHomeRouteByRole(nextProfile.role);
    const currentUrl = this.router?.url ?? '';
    if (!currentUrl.startsWith('/login') && currentUrl !== homeRoute) {
      void this.router?.navigate([homeRoute]);
    }
  }

  async sendPasswordResetEmail(email: string): Promise<{ errorMessage: string | null }> {
    try {
      const { error } = await this.supabase.client.auth.resetPasswordForEmail(email.trim());
      if (error) {
        return { errorMessage: this.translateAuthError(error.message) };
      }
      return { errorMessage: null };
    } catch {
      return {
        errorMessage: 'Koneksi ke Supabase terganggu saat mengirim tautan pemulihan. Silakan coba lagi.',
      };
    }
  }

  getHomeRouteByRole(role: UserRole): string {
    switch (role) {
      case 'company_admin':
        return '/admin/dashboard';
      case 'employee':
        return '/employee/payslips';
      case 'superadmin':
        return '/superadmin/dashboard';
    }
  }

  translateAuthError(rawMessage?: string | null): string {
    const msg = (rawMessage ?? '').toLowerCase();
    if (msg.includes('invalid login credentials')) {
      return 'Email atau kata sandi tidak cocok. Periksa kembali kredensial Anda.';
    }
    if (msg.includes('email not confirmed')) {
      return 'Email Anda belum dikonfirmasi. Buka tautan verifikasi di kotak masuk email kerja Anda.';
    }
    if (msg.includes('already registered') || msg.includes('user already registered')) {
      return 'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.';
    }
    if (msg.includes('rate limit') || msg.includes('too many requests')) {
      return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
    }
    if (msg.includes('network') || msg.includes('failed to fetch')) {
      return 'Koneksi jaringan ke Supabase terganggu. Periksa koneksi internet Anda lalu coba lagi.';
    }
    return rawMessage || 'Terjadi kendala saat memverifikasi kredensial Anda.';
  }

  private async bootstrapSession(): Promise<void> {
    this.bootstrapping = true;
    this.registerAuthStateListener();

    try {
      const { data, error } = await this.supabase.client.auth.getSession();
      if (error || !data.session) {
        this.resetWorkspaceState(true);
        return;
      }

      this.session.set(data.session);
      const profile = await this.fetchProfileByUserId(data.session.user.id, data.session.user);
      if (!profile && this.extractPendingCompany(data.session.user.user_metadata)) {
        const pendingError = await this.tryRegisterPendingCompany(data.session.user);
        if (pendingError === null) {
          await this.fetchProfileByUserId(data.session.user.id, data.session.user);
        }
      }
    } catch {
      this.resetWorkspaceState(true);
    } finally {
      this.bootstrapping = false;
    }
  }

  private registerAuthStateListener(): void {
    if (this.authListenerRegistered) {
      return;
    }
    this.authListenerRegistered = true;

    this.supabase.client.auth.onAuthStateChange((event, nextSession) => {
      const prevProfileId = this.profile()?.id ?? null;
      this.session.set(nextSession);

      if (event === 'SIGNED_OUT' || !nextSession?.user) {
        this.resetWorkspaceState(true);
        if (prevProfileId) {
          setTimeout(() => {
            const url = this.router?.url ?? '';
            if (!this.session() && !this.isPublicRoute(url)) {
              void this.router?.navigate(['/login']);
            }
          }, 0);
        }
        return;
      }

      // INITIAL_SESSION is handled once by bootstrapSession() so startup never double-fetches.
      if (event === 'INITIAL_SESSION' && (this.bootstrapping || this.initialized())) {
        return;
      }

      const targetUser = nextSession.user;

      // Multi-tab account switch: clear previous user's state & caches immediately, then load new user & redirect.
      if (prevProfileId && prevProfileId !== targetUser.id) {
        this.resetWorkspaceState(false);
        setTimeout(() => {
          void this.handleCrossTabUserSwitch(targetUser);
        }, 0);
        return;
      }

      // Never run Supabase queries synchronously inside onAuthStateChange (avoids navigator.locks contention).
      if (prevProfileId !== targetUser.id) {
        setTimeout(() => {
          if (this.session()?.user.id === targetUser.id && this.profile()?.id !== targetUser.id) {
            void this.fetchProfileByUserId(targetUser.id, targetUser);
          }
        }, 0);
      }
    });
  }

  private extractPendingCompany(
    metadata: Record<string, unknown> | undefined,
  ): PendingCompanyMetadata | null {
    const raw = metadata?.['pending_company'];
    if (!raw || typeof raw !== 'object') {
      return null;
    }
    const obj = raw as Record<string, unknown>;
    const companyName = typeof obj['company_name'] === 'string' ? obj['company_name'].trim() : '';
    const industry = typeof obj['industry'] === 'string' ? obj['industry'].trim() : '';
    const fullName = typeof obj['full_name'] === 'string' ? obj['full_name'].trim() : '';
    const address = typeof obj['address'] === 'string' ? obj['address'].trim() : null;

    if (!companyName || !fullName) {
      return null;
    }
    return {
      company_name: companyName,
      industry,
      full_name: fullName,
      address: address || null,
    };
  }

  /**
   * Completes company registration automatically if an owner signed up with
   * email confirmation ON and has now logged in for the first time.
   * Returns `null` on success, or an Indonesian error message if unavailable/failed.
   */
  private async tryRegisterPendingCompany(user: User): Promise<string | null> {
    const pending = this.extractPendingCompany(user.user_metadata);
    if (!pending) {
      return 'Profil akun belum ditemukan. Jika Anda karyawan, minta Company Admin membuatkan akun login melalui menu Karyawan.';
    }

    const { error: rpcError } = await this.supabase.client.rpc('register_company', {
      p_company_name: pending.company_name,
      p_industry: pending.industry,
      p_full_name: pending.full_name,
      p_address: pending.address ?? null,
    });

    if (rpcError) {
      return rpcError.message || 'Gagal membentuk workspace perusahaan setelah verifikasi email.';
    }

    return null;
  }

  private async fetchProfileByUserId(userId: string, _user?: User): Promise<Profile | null> {
    if (this.inFlightProfile?.userId === userId) {
      return this.inFlightProfile.promise;
    }

    let requestPromise!: Promise<Profile | null>;
    requestPromise = this.executeProfileFetch(userId).finally(() => {
      if (this.inFlightProfile?.promise === requestPromise) {
        this.inFlightProfile = null;
      }
    });

    this.inFlightProfile = { userId, promise: requestPromise };
    return requestPromise;
  }

  private async executeProfileFetch(userId: string): Promise<Profile | null> {
    try {
      const { data, error } = await this.supabase.client
        .from('profiles')
        .select('id, company_id, full_name, email, role, created_at')
        .eq('id', userId)
        .maybeSingle<Profile>();

      if (error) {
        // Transient query failure must not log out or wipe an already valid profile for the same user.
        return this.profile()?.id === userId ? this.profile() : null;
      }

      if (!data || !isValidUserRole(data.role)) {
        this.profile.set(null);
        this.company.set(null);
        this.layoutContext.resetContext();
        return null;
      }

      this.profile.set(data);
      this.layoutContext.syncProfile(data);

      if (data.company_id) {
        await this.fetchCompanyStatus(data.company_id);
      } else {
        this.company.set(null);
        this.layoutContext.syncCompany(null);
      }

      return data;
    } catch {
      return this.profile()?.id === userId ? this.profile() : null;
    }
  }

  /**
   * Uses SECURITY DEFINER RPC `get_my_company_status()` (expanded in 0004_fix_payslips_perf.sql)
   * so all company fields remain readable in a single RPC call even when tenant is `suspended`.
   */
  private async fetchCompanyStatus(_companyId: string | null): Promise<Company | null> {
    try {
      let resolved: Company | null = null;

      if (typeof this.supabase.client.rpc === 'function') {
        const { data: statusData, error: statusError } = await this.supabase.client.rpc(
          'get_my_company_status',
        );

        const row: MyCompanyStatus | null = Array.isArray(statusData)
          ? (statusData[0] as MyCompanyStatus | undefined) ?? null
          : (statusData as MyCompanyStatus | null);

        if (!statusError && row?.company_id) {
          resolved = {
            id: row.company_id,
            name: row.name,
            industry: row.industry ?? null,
            address: row.address ?? null,
            logo_url: row.logo_url ?? null,
            plan: row.plan,
            status: row.status,
            max_employees: row.max_employees ?? (row.plan === 'starter' ? 15 : 2147483647),
            created_at: '',
          };
        }
      }

      if (resolved) {
        this.company.set(resolved);
        this.layoutContext.activeCompany.set(resolved);
        return resolved;
      }

      return this.company();
    } catch {
      return this.company();
    }
  }
}
