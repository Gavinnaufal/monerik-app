import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AlertBannerComponent } from '../../shared/ui/alert-banner/alert-banner';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * ForgotPasswordPageComponent (/forgot-password) — FigCraft Page 07 `Public/ForgotPassword/Default` (2151)
 * using Page 04 components.
 */
@Component({
  selector: 'mnk-forgot-password-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    NgOptimizedImage,
    ButtonDirective,
    IconComponent,
    AlertBannerComponent,
    ErrorStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[440px]">
      <section class="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
        <img
          ngSrc="assets/brand/monerik-lockup-light.svg"
          alt="Monerik"
          width="141"
          height="32"
          class="h-8 w-auto"
        />

        <h1 class="mt-5 text-[22px] font-bold leading-[30px] tracking-tight text-zinc-950">
          Atur Ulang Kata Sandi
        </h1>
        <p class="mt-1.5 text-sm leading-6 text-zinc-600">
          Masukkan email kerja Anda. Kami akan mengirimkan tautan pemulihan kata sandi ke kotak masuk Anda.
        </p>

        @if (serverError()) {
          <div class="mt-4">
            <mnk-error-state
              title="Gagal mengirim tautan pemulihan"
              [message]="serverError()!"
              retryLabel="Coba Lagi"
              [retrying]="submitting()"
              (retry)="onSubmit()"
            />
          </div>
        }

        @if (sentToEmail()) {
          <div class="mt-5">
            <mnk-alert-banner
              tone="success"
              [message]="'Tautan pemulihan telah dikirim ke ' + sentToEmail() + '. Periksa kotak masuk atau folder spam Anda.'"
            />
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="mt-6 space-y-4" novalidate>
          <div>
            <label for="fp-email" class="block text-[13px] font-normal text-zinc-950">
              Email Kerja <span class="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="fp-email"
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
                <span>Masukkan alamat email kerja yang valid.</span>
              </p>
            }
          </div>

          <button
            type="submit"
            mnkBtn="primary"
            size="lg"
            [block]="true"
            [disabled]="submitting()"
          >
            @if (submitting()) {
              <mnk-icon name="spinner" size="sm" [spin]="true" />
              <span>Mengirim Tautan...</span>
            } @else {
              <span>Kirim Tautan Pemulihan</span>
            }
          </button>
        </form>

        <div class="mt-5">
          <a
            routerLink="/login"
            class="inline-flex items-center gap-1.5 text-[13px] font-medium text-emerald-700 hover:underline"
          >
            <mnk-icon name="arrow-left" size="xs" />
            <span>Kembali ke Masuk ke Workspace</span>
          </a>
        </div>
      </section>
    </div>
  `,
})
export class ForgotPasswordPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  protected readonly submitting = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly sentToEmail = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected emailInvalid(): boolean {
    const c = this.form.controls.email;
    return c.touched && c.invalid;
  }

  protected async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toastService.warning('Masukkan email kerja Anda terlebih dahulu.');
      return;
    }

    this.submitting.set(true);
    this.serverError.set(null);

    const email = this.form.getRawValue().email.trim();
    const { errorMessage } = await this.authService.sendPasswordResetEmail(email);

    this.submitting.set(false);

    if (errorMessage) {
      this.serverError.set(errorMessage);
      this.toastService.error(errorMessage);
      return;
    }

    this.sentToEmail.set(email);
    this.toastService.success(`Tautan pemulihan kata sandi dikirim ke ${email}.`);
  }
}
