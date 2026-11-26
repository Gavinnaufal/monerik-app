import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon';

/**
 * Accessible standard Modal dialog (`rounded-xl`, `border-zinc-200`, Elevation MD) matching FigCraft 04 Components.
 */
@Component({
  selector: 'mnk-modal',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          (click)="closed.emit()"
          aria-hidden="true"
          class="fixed inset-0 bg-zinc-950/50"
        ></div>

        <section
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
          [class]="maxWidthClass()"
          class="relative z-10 w-full rounded-xl border border-zinc-200 bg-white p-6 shadow-[var(--shadow-md)]"
        >
          <header class="flex items-start justify-between gap-4">
            <div>
              <h2 class="text-lg font-medium text-zinc-950">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="mt-1 text-xs text-zinc-600">{{ subtitle() }}</p>
              }
            </div>

            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Tutup dialog"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon name="times" size="md" />
            </button>
          </header>

          <div class="mt-4">
            <ng-content />
          </div>
        </section>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly maxWidthClass = input<string>('max-w-[480px]');
  readonly closed = output<void>();

  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
