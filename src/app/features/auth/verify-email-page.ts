import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OnboardingService } from '../../core/services/onboarding.service';
import { AlertBannerComponent } from '../../shared/ui/alert-banner/alert-banner';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ErrorStateComponent } from '../../shared/ui/error-state/error-state';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * VerifyEmailPageComponent (/verify-email) — FigCraft `Public/VerifyEmail/Default - Desktop` (2157).
 */
@Component({
  selector: 'mnk-verify-email-page',
  imports: [
    FormsModule,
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

        <h1 class="mt-5 text-[22px] font-medium leading-[30px] tracking-tight text-zinc-950">
          Verifikasi Email Kerja Anda
        </h1>

        <div class="mt-4">
          <mnk-alert-banner
            tone="success"
            [message]="email() ? 'Dikirim ke: ' + email() : 'Periksa kotak masuk email kerja Anda untuk tautan konfirmasi.'"
          />
        </div>

        <p class="mt-3 text-xs leading-5 text-zinc-600">
          Akun autentikasi Anda telah dibuat. Klik tautan konfirmasi di email kerja Anda, lalu masuk kembali ke workspace agar perusahaan otomatis diaktifkan.
        </p>

        @if (!hasQueryEmail()) {
          <div class="mt-4">
            <label for="verify-email-input" class="block text-[13px] font-normal text-zinc-950">
              Email Kerja untuk Kirim Ulang
            </label>
            <input
              id="verify-email-input"
              type="email"
              [(ngModel)]="manualEmail"
              placeholder="rina@kreasinusantara.co.id"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        }

        @if (serverError()) {
          <div class="mt-4">
            <mnk-error-state
              title="Gagal mengirim ulang tautan"
              [message]="serverError()!"
              retryLabel="Coba Lagi"
              [retrying]="resending()"
              (retry)="onResendEmail()"
            />
          </div>
        }

        <div class="mt-5 space-y-4">
          <button
            type="button"
            mnkBtn="secondary"
            size="lg"
            [block]="true"
            [disabled]="resending() || resendCooldown() > 0 || !resolvedEmail()"
            (click)="onResendEmail()"
          >
            @if (resending()) {
              <mnk-icon name="spinner" size="sm" [spin]="true" />
              <span>Mengirim Ulang Tautan...</span>
            } @else if (resendCooldown() > 0) {
              <span>Kirim Ulang Tautan ({{ resendCooldown() }}d)</span>
            } @else {
              <span>Kirim Ulang Tautan</span>
            }
          </button>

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
export class VerifyEmailPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly onboardingService = inject(OnboardingService);
  private readonly toastService = inject(ToastService);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly email = signal('');
  protected readonly hasQueryEmail = signal(false);
  protected manualEmail = '';

  protected readonly resending = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly resendCooldown = signal(0);

  ngOnInit(): void {
    const emailParam = (this.route.snapshot.queryParamMap.get('email') ?? '').trim();
    if (emailParam) {
      this.email.set(emailParam);
      this.hasQueryEmail.set(true);
      this.startCooldown(45);
    }
  }

  ngOnDestroy(): void {
    this.clearCooldown();
  }

  protected resolvedEmail(): string {
    return (this.email() || this.manualEmail).trim();
  }

  protected async onResendEmail(): Promise<void> {
    const target = this.resolvedEmail();
    if (!target || this.resendCooldown() > 0) return;

    this.resending.set(true);
    this.serverError.set(null);

    const { errorMessage } = await this.onboardingService.resendConfirmationEmail(target);
    this.resending.set(false);

    if (errorMessage) {
      this.serverError.set(errorMessage);
      this.toastService.error(errorMessage);
      return;
    }

    this.email.set(target);
    this.startCooldown(45);
    this.toastService.success(`Tautan verifikasi baru telah dikirim ke ${target}.`);
  }

  private startCooldown(seconds: number): void {
    this.clearCooldown();
    this.resendCooldown.set(seconds);
    this.cooldownTimer = setInterval(() => {
      const next = this.resendCooldown() - 1;
      if (next <= 0) {
        this.clearCooldown();
        this.resendCooldown.set(0);
      } else {
        this.resendCooldown.set(next);
      }
    }, 1000);
  }

  private clearCooldown(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }
}
