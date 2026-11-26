import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonDirective } from '../button/button';
import { IconComponent } from '../icon/icon';

export type ConfirmDialogTone = 'destructive' | 'brandApprove' | 'primary';

/**
 * Destructive / Irreversible Confirmation Dialog (`role="alertdialog"`) matching FigCraft
 * `Modal/ConfirmDestructive/Default` (1548).
 */
@Component({
  selector: 'mnk-confirm-dialog',
  imports: [ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          (click)="onBackdropClick()"
          aria-hidden="true"
          class="fixed inset-0 bg-zinc-950/50 transition-opacity"
        ></div>

        <section
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="mnk-confirm-title"
          aria-describedby="mnk-confirm-desc"
          class="relative z-10 w-full max-w-[480px] rounded-xl border border-zinc-200 bg-white p-6 shadow-[var(--shadow-md)]"
        >
          @if (badgeText()) {
            <div class="mb-2.5 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.04em] text-red-700">
              <mnk-icon name="exclamation-triangle" size="sm" class="text-red-600" />
              <span>{{ badgeText() }}</span>
            </div>
          }

          <h2 id="mnk-confirm-title" class="text-xl font-medium leading-7 text-zinc-950">
            {{ title() }}
          </h2>

          <p id="mnk-confirm-desc" class="mt-2.5 text-sm leading-5 text-zinc-600">
            {{ description() }}
          </p>

          <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              mnkBtn="secondary"
              [disabled]="busy()"
              (click)="cancelled.emit()"
            >
              {{ cancelLabel() }}
            </button>

            @if (secondaryLabel()) {
              <button
                type="button"
                mnkBtn="secondary"
                [disabled]="busy()"
                (click)="secondaryAction.emit()"
              >
                {{ secondaryLabel() }}
              </button>
            }

            <button
              type="button"
              [mnkBtn]="confirmButtonVariant()"
              [disabled]="busy()"
              (click)="confirmed.emit()"
            >
              @if (busy()) {
                <mnk-icon name="spinner" size="sm" [spin]="true" />
              } @else if (tone() === 'brandApprove') {
                <mnk-icon name="check-circle" size="sm" />
              }
              <span>{{ busy() ? busyLabel() : confirmLabel() }}</span>
            </button>
          </div>
        </section>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly badgeText = input<string>('AKSI TIDAK DAPAT DIBATALKAN (ROLE="ALERTDIALOG")');
  readonly cancelLabel = input<string>('Batal');
  readonly confirmLabel = input<string>('Ya, Lanjutkan');
  readonly busyLabel = input<string>('Memproses...');
  readonly secondaryLabel = input<string>('');
  readonly tone = input<ConfirmDialogTone>('destructive');
  readonly busy = input<boolean>(false);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  readonly secondaryAction = output<void>();

  protected readonly confirmButtonVariant = computed(() => {
    switch (this.tone()) {
      case 'brandApprove':
        return 'brandApprove' as const;
      case 'primary':
        return 'primary' as const;
      case 'destructive':
      default:
        return 'destructive' as const;
    }
  });

  protected onBackdropClick(): void {
    if (!this.busy()) {
      this.cancelled.emit();
    }
  }

  protected onEscape(): void {
    if (this.open() && !this.busy()) {
      this.cancelled.emit();
    }
  }
}
