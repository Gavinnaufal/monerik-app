import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';

/**
 * ForbiddenPageComponent (/403) — FigCraft `Public/System/403Forbidden` (2170).
 */
@Component({
  selector: 'mnk-forbidden-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-403.svg"
        alt="Ilustrasi akses ditolak"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-red-700">
        HTTP 403 &bull; AKSES DITOLAK (RLS / ROLE GUARD)
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Anda tidak memiliki izin mengakses halaman ini
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Peran akun Anda tidak mencakup modul ini. Hubungi Company Admin jika Anda memerlukan akses.
      </p>

      <div class="mt-6">
        <a routerLink="/" mnkBtn="primary" size="md">
          Kembali ke Beranda
        </a>
      </div>
    </section>
  `,
})
export class ForbiddenPageComponent {}
