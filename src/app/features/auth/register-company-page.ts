import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { OnboardingService } from '../../core/services/onboarding.service';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state';
import { IconComponent } from '../../shared/ui/icon/icon';
import { LoadingSkeletonComponent } from '../../shared/ui/loading-skeleton/loading-skeleton';
import { ToastService } from '../../shared/ui/toast/toast.service';

const INDUSTRY_OPTIONS = [
  'Teknologi & Layanan Digital',
  'Teknologi Finansial (Fintech)',
  'Ritel & E-Commerce',
  'Manufaktur & Produksi',
  'Jasa Profesional & Konsultan',
  'Kuliner & F&B',
  'Kesehatan & Farmasi',
  'Logistik & Transportasi',
  'Lainnya',
] as const;

/**
 * RegisterCompanyPageComponent (/register-company) — FigCraft `Public/RegisterCompany/Default` (2120).
 * Redirects to `/verify-email` when Confirm Email is ON (no active session after signUp).
 */
@Component({
  selector: 'mnk-register-company-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgOptimizedImage,
    ButtonDirective,
    IconComponent,
    LoadingSkeletonComponent,
    ErrorStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[520px]">
      @if (!authService.initialized()) {
        <mnk-loading-skeleton
          variant="card"
          [count]="1"
          ariaLabel="Memuat formulir pendaftaran perusahaan"
        />
      } @else {
        <!-- Main Self-Service Onboarding Form Card (FigCraft 2120) -->
        <section class="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div class="flex items-center justify-between gap-4">
            <img
              ngSrc="assets/brand/monerik-lockup-light.svg"
              alt="Monerik"
              width="141"
              height="32"
              class="h-8 w-auto"
            />
            <span class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
              Setup &lt; 2 Menit
            </span>
          </div>

          <h1 class="mt-5 text-[22px] font-bold leading-[30px] tracking-tight text-zinc-950">
            Daftarkan Perusahaan Baru
          </h1>

          @if (submitting()) {
            <div
              role="status"
              aria-live="polite"
              class="mt-4 flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs font-medium text-zinc-700"
            >
              <svg aria-hidden="true" class="h-4 w-4 animate-spin text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="9" class="opacity-25" />
                <path d="M21 12a9 9 0 0 0-9-9" />
              </svg>
              <span>{{ submitStageLabel() }}</span>
            </div>
          }

          @if (serverError()) {
            <div class="mt-4">
              <mnk-error-state
                title="Pendaftaran perusahaan belum berhasil"
                [message]="serverError()!"
                retryLabel="Coba Lagi"
                [retrying]="submitting()"
                (retry)="retrySubmit()"
              />
            </div>
          }

          <form
            [formGroup]="registerForm"
            (ngSubmit)="onSubmit()"
            class="mt-6 space-y-4"
            novalidate
          >
            <!-- Nama Perusahaan -->
            <div>
              <label for="reg-company-name" class="block text-[13px] font-normal text-zinc-950">
                Nama Perusahaan (PT / CV) <span class="text-red-600" aria-hidden="true">*</span>
              </label>
              <input
                id="reg-company-name"
                type="text"
                formControlName="companyName"
                placeholder="PT Kreasi Nusantara Digital"
                [attr.aria-invalid]="isInvalid('companyName')"
                [class]="
                  isInvalid('companyName')
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-zinc-200 focus:border-emerald-600'
                "
                class="mt-1.5 block h-10 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
              />
              @if (isInvalid('companyName')) {
                <p role="alert" class="mt-1 text-xs text-red-700">
                  Nama perusahaan wajib diisi (minimal 3 karakter).
                </p>
              }
            </div>

            <!-- Bidang Usaha & Nama Company Owner -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label for="reg-industry" class="block text-[13px] font-normal text-zinc-950">
                  Bidang Usaha <span class="text-red-600" aria-hidden="true">*</span>
                </label>
                <select
                  id="reg-industry"
                  formControlName="industry"
                  [attr.aria-invalid]="isInvalid('industry')"
                  [class]="
                    isInvalid('industry')
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-zinc-200 focus:border-emerald-600'
                  "
                  class="mt-1.5 block h-10 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 focus:outline-none"
                >
                  <option value="" disabled>Pilih bidang usaha</option>
                  @for (opt of industryOptions; track opt) {
                    <option [value]="opt">{{ opt }}</option>
                  }
                </select>
                @if (isInvalid('industry')) {
                  <p role="alert" class="mt-1 text-xs text-red-700">
                    Pilih bidang usaha perusahaan Anda.
                  </p>
                }
              </div>

              <div>
                <label for="reg-full-name" class="block text-[13px] font-normal text-zinc-950">
                  Nama Company Owner <span class="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="reg-full-name"
                  type="text"
                  formControlName="fullName"
                  autocomplete="name"
                  placeholder="Rina Hartono"
                  [attr.aria-invalid]="isInvalid('fullName')"
                  [class]="
                    isInvalid('fullName')
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-zinc-200 focus:border-emerald-600'
                  "
                  class="mt-1.5 block h-10 w-full rounded-lg border bg-white px-3 text-sm font-medium text-zinc-950 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none"
                />
                @if (isInvalid('fullName')) {
                  <p role="alert" class="mt-1 text-xs text-red-700">
                    Nama lengkap pemilik wajib diisi.
                  </p>
                }
              </div>
            </div>

            <!-- Bidang Usaha Custom -->
            @if (isOtherIndustrySelected()) {
              <div>
                <label for="reg-custom-industry" class="block text-[13px] font-normal text-zinc-950">
                  Sebutkan Bidang Usaha <span class="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="reg-custom-industry"
                  type="text"
                  formControlName="customIndustry"
                  placeholder="Contoh: Agribisnis & Perkebunan"
                  class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none"
                />
                @if (otherIndustryMissing()) {
                  <p role="alert" class="mt-1 text-xs text-red-700">
                    Tuliskan nama bidang usaha perusahaan Anda.
                  </p>
                }
              </div>
            }

            <!-- Alamat Perusahaan -->
            <div>
              <label for="reg-address" class="block text-[13px] font-normal text-zinc-950">
                Alamat Perusahaan (Kop Slip Gaji)
              </label>
              <input
                id="reg-address"
                type="text"
                formControlName="address"
                autocomplete="street-address"
                placeholder="Jl. Jend. Sudirman Kav. 45, Jakarta Selatan 12930"
                class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <!-- Email Kerja Owner -->
            <div>
              <label for="reg-email" class="block text-[13px] font-normal text-zinc-950">
                Email Kerja Owner <span class="text-red-600" aria-hidden="true">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="rina@kreasinusantara.co.id"
                [attr.aria-invalid]="isInvalid('email')"
                [class]="
                  isInvalid('email')
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-zinc-200 focus:border-emerald-600'
                "
                class="mt-1.5 block h-10 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
              />
              @if (isInvalid('email')) {
                <p role="alert" class="mt-1 text-xs text-red-700">
                  Masukkan alamat email kerja yang valid.
                </p>
              }
            </div>

            <!-- Kata Sandi Akun Owner -->
            <div>
              <label for="reg-password" class="block text-[13px] font-normal text-zinc-950">
                Kata Sandi Akun Owner <span class="text-red-600" aria-hidden="true">*</span>
              </label>
              <div class="relative mt-1.5">
                <input
                  id="reg-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="new-password"
                  placeholder="Minimal 8 karakter"
                  [attr.aria-invalid]="isInvalid('password')"
                  [class]="
                    isInvalid('password')
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-zinc-300 focus:border-emerald-600'
                  "
                  class="block h-10 w-full rounded-lg border bg-white pr-24 pl-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
                />
                <button
                  type="button"
                  (click)="togglePasswordVisibility()"
                  class="absolute top-1/2 right-3 -translate-y-1/2 rounded px-1.5 py-1 text-xs font-medium text-emerald-700 hover:underline"
                >
                  {{ showPassword() ? 'Sembunyikan' : 'Tampilkan' }}
                </button>
              </div>
              @if (isInvalid('password')) {
                <p role="alert" class="mt-1 text-xs text-red-700">
                  Kata sandi wajib diisi minimal 8 karakter.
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
                <span>Memproses Pendaftaran...</span>
              } @else {
                <span>Daftarkan Perusahaan</span>
              }
            </button>
          </form>

          <div class="mt-5 text-[13px] font-medium text-zinc-600">
            Sudah punya akun perusahaan?
            <a
              routerLink="/login"
              class="inline-flex items-center gap-1 text-emerald-700 hover:underline"
            >
              <span>Masuk ke Workspace</span>
              <span aria-hidden="true">&rarr;</span>
            </a>
          </div>
        </section>
      }
    </div>
  `,
})
export class RegisterCompanyPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly onboardingService = inject(OnboardingService);
  private readonly toastService = inject(ToastService);
  protected readonly authService = inject(AuthService);

  protected readonly industryOptions = INDUSTRY_OPTIONS;

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly submitStageLabel = signal('Membuat akun autentikasi...');

  protected readonly registerForm = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.minLength(3)]],
    industry: ['', [Validators.required]],
    customIndustry: [''],
    address: [''],
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected readonly isOtherIndustrySelected = computed(
    () => this.registerForm.controls.industry.value === 'Lainnya',
  );

  ngOnInit(): void {
    void this.authService.ensureInitialized();
  }

  protected isInvalid(
    field: 'companyName' | 'industry' | 'fullName' | 'email' | 'password',
  ): boolean {
    const control = this.registerForm.controls[field];
    return control.touched && control.invalid;
  }

  protected otherIndustryMissing(): boolean {
    return (
      this.registerForm.controls.industry.value === 'Lainnya' &&
      this.registerForm.controls.customIndustry.touched &&
      this.registerForm.controls.customIndustry.value.trim().length < 2
    );
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((v) => !v);
  }

  protected retrySubmit(): void {
    this.serverError.set(null);
    void this.onSubmit();
  }

  protected async onSubmit(): Promise<void> {
    const raw = this.registerForm.getRawValue();
    const resolvedIndustry =
      raw.industry === 'Lainnya' ? raw.customIndustry.trim() : raw.industry.trim();

    if (this.registerForm.invalid || resolvedIndustry.length < 2) {
      this.registerForm.markAllAsTouched();
      this.toastService.warning('Periksa kembali seluruh kolom pendaftaran perusahaan.');
      return;
    }

    this.submitting.set(true);
    this.serverError.set(null);
    this.submitStageLabel.set(
      this.authService.session()
        ? 'Menyiapkan workspace perusahaan (RPC register_company)...'
        : '1/2 Membuat akun autentikasi & menyiapkan workspace...',
    );

    const result = await this.onboardingService.registerCompanyOwner({
      companyName: raw.companyName,
      industry: resolvedIndustry,
      address: raw.address.trim() || null,
      fullName: raw.fullName,
      email: raw.email,
      password: raw.password,
    });

    this.submitting.set(false);

    if (result.status === 'email_confirmation_required') {
      this.toastService.info(
        'Konfirmasi email diperlukan. Silakan cek kotak masuk email kerja Anda.',
      );
      await this.router.navigate(['/verify-email'], {
        queryParams: { email: result.email },
      });
      return;
    }

    if (result.status !== 'completed') {
      const msg = result.errorMessage ?? 'Terjadi kesalahan saat mendaftarkan perusahaan.';
      this.serverError.set(msg);
      this.toastService.error(msg);
      return;
    }

    this.toastService.success(
      `Workspace ${raw.companyName.trim()} berhasil aktif. Selamat datang, ${raw.fullName.trim()}!`,
    );
    await this.router.navigate(['/admin/dashboard']);
  }
}
