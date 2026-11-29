import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';

/**
 * MaintenancePageComponent (/maintenance) — FigCraft `Public/System/Maintenance - Desktop` (2188).
 */
@Component({
  selector: 'mnk-maintenance-page',
  imports: [RouterLink, NgOptimizedImage, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="mx-auto flex max-w-[480px] flex-col rounded-xl border border-zinc-200 bg-white p-8"
    >
      <img
        ngSrc="assets/illustrations/illust-system-maintenance.svg"
        alt="Ilustrasi pemeliharaan sistem terjadwal"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />

      <p class="mt-6 text-[11px] font-medium uppercase tracking-[0.06em] text-emerald-700">
        PEMELIHARAAN SISTEM TERJADWAL
      </p>

      <h1 class="mt-2 text-xl font-medium leading-7 text-zinc-950">
        Pemeliharaan Terjadwal Sistem
      </h1>

      <p class="mt-2 text-sm leading-6 text-zinc-600">
        Monerik sedang melakukan pembaruan keamanan terjadwal. Layanan akan segera kembali normal.
      </p>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" mnkBtn="primary" size="md" (click)="checkStatus()">
          <mnk-icon name="refresh" size="sm" />
          <span>Periksa Status</span>
        </button>
        <a routerLink="/" mnkBtn="secondary" size="md">
          Kembali ke Beranda
        </a>
      </div>
    </section>
  `,
})
export class MaintenancePageComponent {
  protected checkStatus(): void {
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload();
    }
  }
}
