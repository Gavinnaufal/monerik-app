import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from '../button/button';
import { IconComponent } from '../icon/icon';

/**
 * Accessible error banner/card with a "Coba Lagi" retry trigger matching FigCraft
 * `AlertBanner/Danger/Inline` (1509) & `ErrorRow` (1603).
 */
@Component({
  selector: 'mnk-error-state',
  imports: [ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <section
      role="alert"
      class="flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center"
    >
      <div class="flex items-start gap-3">
        <mnk-icon name="exclamation-circle" size="md" class="mt-0.5 text-red-600" />
        <div>
          <h2 class="text-sm font-medium text-red-700">
            {{ title() }}
          </h2>
          <p class="mt-1 text-[13px] leading-[18px] text-red-700">
            {{ message() }}
          </p>
        </div>
      </div>

      <button
        type="button"
        mnkBtn="destructiveSoft"
        [disabled]="retrying()"
        (click)="retry.emit()"
        class="border-red-200 bg-white hover:bg-red-100/70"
      >
        <mnk-icon name="refresh" size="sm" [spin]="retrying()" />
        <span>{{ retrying() ? 'Memuat Ulang...' : retryLabel() }}</span>
      </button>
    </section>
  `,
})
export class ErrorStateComponent {
  readonly title = input<string>('Gagal memuat data');
  readonly message = input<string>(
    'Koneksi ke server Supabase terganggu atau akses ditolak. Silakan coba kembali beberapa saat lagi.',
  );
  readonly retryLabel = input<string>('Coba Lagi');
  readonly retrying = input<boolean>(false);
  readonly retry = output<void>();
}
