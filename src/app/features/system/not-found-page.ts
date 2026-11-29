import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';

/**
 * Branded 404 Not Found page matching FigCraft `Public/System/404NotFound` (2163).
 */
@Component({
  selector: 'mnk-not-found-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-404.svg"
        alt="Ilustrasi halaman tidak ditemukan"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-emerald-700">
        HTTP 404 &bull; HALAMAN TIDAK DITEMUKAN
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Halaman yang Anda cari tidak tersedia
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Periksa kembali URL atau kembali ke beranda workspace Monerik Anda.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <a routerLink="/" mnkBtn="primary" size="md">
          Kembali ke Beranda
        </a>
        <a routerLink="/login" mnkBtn="secondary" size="md">
          Masuk ke Akun
        </a>
      </div>
    </section>
  `,
})
export class NotFoundPageComponent {}
