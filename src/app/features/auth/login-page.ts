import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AlertBannerComponent } from '../../shared/ui/alert-banner/alert-banner';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state';
import { IconComponent } from '../../shared/ui/icon/icon';
import { LoadingSkeletonComponent } from '../../shared/ui/loading-skeleton/loading-skeleton';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * LoginPageComponent (/login) — FigCraft Page 07 `Public/Login/Default` (2076)
 * & `ErrorAndLoading` (2099) using Page 04 components.
 */
@Component({
  selector: 'mnk-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgOptimizedImage,
    ButtonDirective,
    IconComponent,
    AlertBannerComponent,
    LoadingSkeletonComponent,
    ErrorStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[440px]">
      @if (!authService.initialized()) {
        <mnk-loading-skeleton
          variant="card"
          [count]="1"
          ariaLabel="Memeriksa sesi login"
        />
      } @else {
        <section class="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <a routerLink="/" aria-label="Kembali ke beranda Monerik" class="inline-flex rounded-lg">
            <img
              ngSrc="assets/brand/monerik-lockup-light.svg"
              alt="Monerik"
              width="141"
              height="32"
              class="h-8 w-auto"
            />
          </a>

          <h1 class="mt-5 text-[22px] font-medium leading-[30px] tracking-tight text-zinc-950">
            Masuk ke Monerik
          </h1>

          @if (redirectTarget()) {
            <div class="mt-4">
              <mnk-alert-banner
                tone="warning"
                [message]="'Sesi Anda belum aktif untuk membuka ' + redirectTarget() + '. Silakan masuk terlebih dahulu.'"
              />
            </div>
          }

          @if (serverError()) {
            <div class="mt-4">
              <mnk-error-state
                title="Gagal masuk ke akun"
                [message]="serverError()!"
                retryLabel="Coba Lagi"
                [retrying]="submitting()"
                (retry)="retrySubmit()"
              />
            </div>
          }

          <form
            [formGroup]="loginForm"
            (ngSubmit)="onSubmit()"
            class="mt-6 space-y-4"
            novalidate
          >
            <!-- Email Kerja -->
            <div>
              <label for="login-email" class="block text-[13px] font-normal text-zinc-950">
                Email Kerja <span class="text-red-600" aria-hidden="true">*</span>
              </label>
              <input
                id="login-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="rina.wijaya@nusantaratech.co.id"
                [attr.aria-invalid]="emailInvalid()"
                [class]="
                  emailInvalid()
                    ? 'border-red-600 bg-red-50 text-red-700 focus:border-red-600'
                    : 'border-zinc-200 bg-white text-zinc-950 focus:border-emerald-600'
                "
                class="mt-1.5 block h-10 w-full rounded-lg border px-3 text-sm placeholder:text-zinc-400 focus:outline-none"
              />
              @if (emailInvalid()) {
                <p role="alert" class="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                  <mnk-icon name="exclamation-circle" size="sm" class="text-red-600" />
                  <span>
                    @if (loginForm.controls.email.hasError('required')) {
                      Email kerja wajib diisi.
                    } @else {
                      Format email belum lengkap. Sertakan domain seperti &#64;perusahaan.co.id.
                    }
                  </span>
                </p>
              }
            </div>

            <!-- Kata Sandi -->
            <div>
              <div class="flex items-center justify-between gap-2">
                <label for="login-password" class="block text-[13px] font-normal text-zinc-950">
                  Kata Sandi <span class="text-red-600" aria-hidden="true">*</span>
                </label>
                <a
                  routerLink="/forgot-password"
                  class="text-[13px] font-medium text-emerald-700 hover:underline"
                >
                  Lupa kata sandi?
                </a>
              </div>
              <div class="relative mt-1.5">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="Masukkan kata sandi Anda"
                  [attr.aria-invalid]="passwordInvalid()"
                  [class]="
                    passwordInvalid()
                      ? 'border-red-600 bg-red-50 text-red-700 focus:border-red-600'
                      : 'border-zinc-200 bg-white text-zinc-950 focus:border-emerald-600'
                  "
                  class="block h-10 w-full rounded-lg border pr-24 pl-3 text-sm placeholder:text-zinc-400 focus:outline-none"
                />
                <button
                  type="button"
                  (click)="togglePasswordVisibility()"
                  class="absolute top-1/2 right-3 -translate-y-1/2 rounded px-1.5 py-1 text-xs font-medium text-emerald-700 hover:underline"
                >
                  {{ showPassword() ? 'Sembunyikan' : 'Tampilkan' }}
                </button>
              </div>
              @if (passwordInvalid()) {
                <p role="alert" class="mt-1.5 flex items-center gap-1.5 text-xs text-red-700">
                  <mnk-icon name="exclamation-circle" size="sm" class="text-red-600" />
                  <span>Kata sandi wajib diisi (minimal 6 karakter).</span>
                </p>
              }
            </div>

            <button
              type="submit"
              mnkBtn="primary"
              size="lg"
              [block]="true"
              [disabled]="submitting()"
              class="mt-2"
            >
              @if (submitting()) {
                <mnk-icon name="spinner" size="sm" [spin]="true" />
                <span>Memverifikasi Kredensial...</span>
              } @else {
                <span>Masuk ke Workspace</span>
              }
            </button>
          </form>

          <div class="mt-6 flex items-center justify-center gap-1 border-t border-zinc-200 pt-5 text-[13px] text-zinc-600">
            <span>Belum punya akun perusahaan?</span>
            <a
              routerLink="/register-company"
              class="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
            >
              <span>Daftarkan Perusahaan</span>
              <mnk-icon name="arrow-right" size="xs" />
            </a>
          </div>
        </section>
      }
    </div>
  `,
})
export class LoginPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  protected readonly authService = inject(AuthService);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly redirectTarget = signal<string | null>(null);

  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    void this.authService.ensureInitialized();
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    if (redirect) {
      this.redirectTarget.set(redirect);
    }
  }

  protected emailInvalid(): boolean {
    const control = this.loginForm.controls.email;
    return control.touched && control.invalid;
  }

  protected passwordInvalid(): boolean {
    const control = this.loginForm.controls.password;
    return control.touched && control.invalid;
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected retrySubmit(): void {
    this.serverError.set(null);
    void this.onSubmit();
  }

  protected async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.toastService.warning('Lengkapi email kerja dan kata sandi dengan format yang benar.');
      return;
    }

    this.submitting.set(true);
    this.serverError.set(null);

    const { email, password } = this.loginForm.getRawValue();
    const result = await this.authService.signInWithPassword(email, password);

    this.submitting.set(false);

    if (result.errorMessage || !result.profile) {
      const msg = result.errorMessage ?? 'Gagal masuk ke akun Monerik.';
      this.serverError.set(msg);
      this.toastService.error(msg);
      return;
    }

    const homeRoute = this.authService.getHomeRouteByRole(result.profile.role);
    this.toastService.success(`Selamat datang kembali, ${result.profile.full_name}.`);
    await this.router.navigate([homeRoute]);
  }
}
