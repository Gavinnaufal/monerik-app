import { computed, inject, Injectable, signal } from '@angular/core';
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

export interface AuthSignInResult {
  profile: Profile | null;
  errorMessage: string | null;
}

/**
 * Manages Supabase Auth session hydration, `profiles` + `get_my_company_status()` lookup,
 * pending-company onboarding completion after email verification, and role-based routing.
 * Uses only SUPABASE_URL and SUPABASE_ANON_KEY.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly supabase = inject(SupabaseService);
  private readonly layoutContext = inject(LayoutContextService);

  private initPromise: Promise<void> | null = null;
  private authListenerRegistered = false;

  readonly initialized = signal(false);
  readonly session = signal<Session | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly company = signal<Company | null>(null);

  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly currentRole = computed<UserRole | null>(() => this.profile()?.role ?? null);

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
      this.session.set(null);
      this.profile.set(null);
      this.company.set(null);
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
    this.registerAuthStateListener();

    try {
      const { data, error } = await this.supabase.client.auth.getSession();
      if (error || !data.session) {
        this.session.set(null);
        this.profile.set(null);
        this.company.set(null);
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
      this.session.set(null);
      this.profile.set(null);
      this.company.set(null);
    }
  }

  private registerAuthStateListener(): void {
    if (this.authListenerRegistered) {
      return;
    }
    this.authListenerRegistered = true;

    this.supabase.client.auth.onAuthStateChange((_event, nextSession) => {
      this.session.set(nextSession);
      if (!nextSession?.user) {
        this.profile.set(null);
        this.company.set(null);
        return;
      }

      if (this.profile()?.id !== nextSession.user.id) {
        void this.fetchProfileByUserId(nextSession.user.id, nextSession.user);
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
    try {
      const { data, error } = await this.supabase.client
        .from('profiles')
        .select('id, company_id, full_name, email, role, created_at')
        .eq('id', userId)
        .maybeSingle<Profile>();

      if (error || !data || !isValidUserRole(data.role)) {
        this.profile.set(null);
        this.company.set(null);
        return null;
      }

      this.profile.set(data);
      this.layoutContext.activeProfile.set(data);

      if (data.company_id) {
        await this.fetchCompanyStatus(data.company_id);
      } else {
        this.company.set(null);
      }

      return data;
    } catch {
      this.profile.set(null);
      this.company.set(null);
      return null;
    }
  }

  /**
   * Uses SECURITY DEFINER RPC `get_my_company_status()` so status/name remain readable
   * even when the tenant is `suspended` (compatible before and after `0003_hardening.sql`).
   */
  private async fetchCompanyStatus(companyId: string | null): Promise<Company | null> {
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
            industry: null,
            address: null,
            logo_url: null,
            plan: row.plan,
            status: row.status,
            max_employees: row.plan === 'starter' ? 15 : 2147483647,
            created_at: '',
          };
        }
      }

      const targetId = resolved?.id ?? companyId;
      if (targetId && (!resolved || resolved.status === 'active')) {
        const { data: fullCompany, error: compError } = await this.supabase.client
          .from('companies')
          .select('id, name, industry, address, logo_url, plan, status, max_employees, created_at')
          .eq('id', targetId)
          .maybeSingle<Company>();

        if (!compError && fullCompany) {
          resolved = fullCompany;
        }
      }

      if (resolved) {
        this.company.set(resolved);
        this.layoutContext.activeCompany.set(resolved);
      }
      return resolved;
    } catch {
      return this.company();
    }
  }
}
