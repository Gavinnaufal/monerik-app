import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * OfflinePageComponent (/offline) — FigCraft `Public/System/Offline - Desktop` (2180).
 */
@Component({
  selector: 'mnk-offline-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-offline.svg"
        alt="Ilustrasi jaringan internet terputus"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-amber-700">
        <mnk-icon name="exclamation-triangle" size="xs" class="text-amber-600" />
        <span>OFFLINE &bull; JARINGAN TERPUTUS</span>
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Koneksi Internet Terputus
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Periksa jaringan Wi-Fi atau seluler Anda, lalu klik Coba Hubungkan untuk menyinkronkan data.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" mnkBtn="primary" size="md" (click)="retryConnection()">
          <mnk-icon name="refresh" size="sm" />
          <span>Coba Hubungkan</span>
        </button>
        <a routerLink="/" mnkBtn="secondary" size="md">
          Kembali ke Beranda
        </a>
      </div>
    </section>
  `,
})
export class OfflinePageComponent {
  private readonly toastService = inject(ToastService);

  protected retryConnection(): void {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.toastService.warning('Perangkat masih offline. Periksa koneksi jaringan Anda.');
      return;
    }
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
    }
  }
}
