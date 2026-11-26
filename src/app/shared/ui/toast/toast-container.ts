import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { IconComponent } from '../icon/icon';
import { ToastService, ToastVariant } from './toast.service';

/**
 * Global toast notification container matching FigCraft `Toast/Success/WithUndo` (1509).
 * Uses Elevation/LG strictly for floating toast notifications per FigCraft spec.
 */
@Component({
  selector: 'mnk-toast-container',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pointer-events-none fixed right-4 left-4 z-[60] sm:left-auto sm:w-full sm:max-w-[596px]',
    '[class.bottom-20]': "placement() === 'above-bottom-nav'",
    '[class.md:bottom-6]': "placement() === 'above-bottom-nav'",
    '[class.top-20]': "placement() === 'top-right'",
  },
  template: `
    <div
      class="flex flex-col gap-2"
      role="status"
      aria-live="polite"
      aria-atomic="false"
    >
      @for (toast of toastService.toasts(); track toast.id) {
        <div
          [class]="cardClass(toast.variant)"
          class="pointer-events-auto flex min-h-[60px] items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-[var(--shadow-lg)]"
        >
          <div class="flex min-w-0 items-center gap-3">
            @switch (toast.variant) {
              @case ('success') {
                <mnk-icon name="check-circle" size="sm" class="text-emerald-400" />
              }
              @case ('error') {
                <mnk-icon name="times-circle" size="sm" class="text-red-600" />
              }
              @case ('warning') {
                <mnk-icon name="exclamation-triangle" size="sm" class="text-amber-600" />
              }
              @default {
                <mnk-icon name="info-circle" size="sm" class="text-emerald-400" />
              }
            }
            <p class="text-[13px] font-medium leading-[18px]">{{ toast.message }}</p>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            @if (toast.undoLabel) {
              <button
                type="button"
                (click)="toastService.triggerUndo(toast)"
                [class]="
                  toast.variant === 'success' || toast.variant === 'info'
                    ? 'text-emerald-400 hover:bg-zinc-800'
                    : 'text-emerald-700 hover:bg-white/70'
                "
                class="min-h-10 rounded-lg px-2.5 text-xs font-medium transition-colors"
              >
                {{ toast.undoLabel }}
              </button>
            }
            <button
              type="button"
              (click)="toastService.dismiss(toast.id)"
              aria-label="Tutup notifikasi"
              [class]="
                toast.variant === 'success' || toast.variant === 'info'
                  ? 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                  : 'text-zinc-500 hover:bg-white/60 hover:text-zinc-950'
              "
              class="inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors"
            >
              <mnk-icon name="times" size="sm" />
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
  readonly placement = input<'top-right' | 'above-bottom-nav'>('top-right');

  protected cardClass(variant: ToastVariant): string {
    switch (variant) {
      case 'success':
        return 'border-zinc-800 bg-zinc-950 text-white';
      case 'error':
        return 'border-red-200 bg-red-50 text-red-700';
      case 'warning':
        return 'border-amber-200 bg-amber-50 text-amber-700';
      default:
        return 'border-zinc-800 bg-zinc-950 text-white';
    }
  }
}
