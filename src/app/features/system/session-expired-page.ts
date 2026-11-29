import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';

/**
 * SessionExpiredPageComponent (/session-expired) — FigCraft `Public/System/SessionExpired - Desktop` (2184).
 */
@Component({
  selector: 'mnk-session-expired-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-session-expired.svg"
        alt="Ilustrasi sesi login telah berakhir"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-amber-700">
        SESI BERAKHIR &bull; PERLU MASUK ULANG
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Sesi Anda Telah Berakhir
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Demi keamanan data payroll, sesi login berakhir setelah tidak aktif. Silakan masuk kembali.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <a routerLink="/login" mnkBtn="primary" size="md">
          Masuk Kembali
        </a>
        <a routerLink="/" mnkBtn="secondary" size="md">
          Kembali ke Beranda
        </a>
      </div>
    </section>
  `,
})
export class SessionExpiredPageComponent {}
