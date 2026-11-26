import { inject, Injectable } from '@angular/core';
import { Session } from '@supabase/supabase-js';
import { PendingCompanyMetadata, Profile } from '../models/database.types';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase';

export interface RegisterCompanyPayload {
  fullName: string;
  email: string;
  password: string;
  companyName: string;
  industry: string;
  address?: string | null;
}

export type OnboardingStatus =
  | 'completed'
  | 'email_confirmation_required'
  | 'signup_error'
  | 'rpc_error';

export interface OnboardingResult {
  status: OnboardingStatus;
  email: string;
  hasActiveSession: boolean;
  profile: Profile | null;
  errorMessage: string | null;
}

/**
 * Handles self-service company onboarding with Confirm Email ON or OFF:
 * 1) Creates auth account via supabase.auth.signUp() storing `pending_company` in user_metadata
 * 2) If Confirm Email is ON (no active session), returns `email_confirmation_required` so UI redirects to /verify-email
 * 3) If active session exists, executes RPC `register_company(p_company_name, p_industry, p_full_name, p_address)`
 */
@Injectable({
  providedIn: 'root',
})
export class OnboardingService {
  private readonly supabase = inject(SupabaseService);
  private readonly authService = inject(AuthService);

  async registerCompanyOwner(payload: RegisterCompanyPayload): Promise<OnboardingResult> {
    const email = payload.email.trim();
    const fullName = payload.fullName.trim();
    const companyName = payload.companyName.trim();
    const industry = payload.industry.trim();
    const address = payload.address?.trim() || null;

    let activeSession: Session | null = this.authService.session();

    try {
      // Step 1: Create auth account if session is not already active (allows safe RPC retry)
      if (!activeSession) {
        const pendingCompany: PendingCompanyMetadata = {
          company_name: companyName,
          industry,
          full_name: fullName,
          address,
        };

        const { data: signUpData, error: signUpError } = await this.supabase.client.auth.signUp({
          email,
          password: payload.password,
          options: {
            data: {
              full_name: fullName,
              pending_company: pendingCompany,
            },
          },
        });

        if (signUpError) {
          return {
            status: 'signup_error',
            email,
            hasActiveSession: false,
            profile: null,
            errorMessage: this.authService.translateAuthError(signUpError.message),
          };
        }

        activeSession = signUpData.session ?? null;

        if (!activeSession) {
          const { data: sessionData } = await this.supabase.client.auth.getSession();
          activeSession = sessionData.session ?? null;
        }

        // Step 2: Confirm Email active -> redirect caller to /verify-email
        if (!activeSession) {
          return {
            status: 'email_confirmation_required',
            email,
            hasActiveSession: false,
            profile: null,
            errorMessage: null,
          };
        }

        this.authService.session.set(activeSession);
      }

      // Step 3: Execute Supabase RPC `register_company(p_company_name, p_industry, p_full_name, p_address)`
      const { error: rpcError } = await this.supabase.client.rpc('register_company', {
        p_company_name: companyName,
        p_industry: industry,
        p_full_name: fullName,
        p_address: address,
      });

      if (rpcError) {
        return {
          status: 'rpc_error',
          email,
          hasActiveSession: true,
          profile: null,
          errorMessage: this.translateRpcError(rpcError.message),
        };
      }

      // Step 4: Hydrate newly created `profiles` (company_admin) and `companies` (active)
      const profile = await this.authService.refreshAuthenticatedContext(activeSession);
      if (!profile) {
        return {
          status: 'rpc_error',
          email,
          hasActiveSession: true,
          profile: null,
          errorMessage:
            'Workspace perusahaan terbentuk, tetapi data profil belum dapat dibaca oleh RLS. Silakan coba lagi.',
        };
      }

      return {
        status: 'completed',
        email,
        hasActiveSession: true,
        profile,
        errorMessage: null,
      };
    } catch {
      return {
        status: activeSession ? 'rpc_error' : 'signup_error',
        email,
        hasActiveSession: activeSession !== null,
        profile: null,
        errorMessage:
          'Koneksi ke Supabase terganggu saat mendaftarkan perusahaan. Silakan coba lagi.',
      };
    }
  }

  async resendConfirmationEmail(email: string): Promise<{ errorMessage: string | null }> {
    try {
      const { error } = await this.supabase.client.auth.resend({
        type: 'signup',
        email: email.trim(),
      });

      if (error) {
        return { errorMessage: this.authService.translateAuthError(error.message) };
      }

      return { errorMessage: null };
    } catch {
      return { errorMessage: 'Gagal mengirim ulang email konfirmasi. Silakan coba lagi.' };
    }
  }

  private translateRpcError(rawMessage?: string | null): string {
    const msg = (rawMessage ?? '').toLowerCase();
    if (msg.includes('already') || msg.includes('duplicate') || msg.includes('exists')) {
      return 'Akun ini sudah terhubung dengan perusahaan yang terdaftar.';
    }
    if (msg.includes('permission') || msg.includes('rls') || msg.includes('policy')) {
      return 'Akses ditolak oleh kebijakan keamanan RLS Supabase saat membuat perusahaan.';
    }
    return rawMessage || 'Gagal menjalankan pembuatan workspace perusahaan di server.';
  }
}
