import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';

/**
 * ServerErrorPageComponent (/500) — FigCraft `Public/System/500ServerError - Desktop` (2175).
 */
@Component({
  selector: 'mnk-server-error-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-500.svg"
        alt="Ilustrasi gangguan server"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-red-700">
        HTTP 500 &bull; GANGGUAN SERVER
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Terjadi kendala pada server kami
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Tim teknis telah menerima laporan otomatis. Silakan klik Muat Ulang beberapa saat lagi.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" mnkBtn="primary" size="md" (click)="reloadPage()">
          <mnk-icon name="refresh" size="sm" />
          <span>Muat Ulang</span>
        </button>
        <a routerLink="/" mnkBtn="secondary" size="md">
          Kembali ke Beranda
        </a>
      </div>
    </section>
  `,
})
export class ServerErrorPageComponent {
  protected reloadPage(): void {
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
    }
  }
}
