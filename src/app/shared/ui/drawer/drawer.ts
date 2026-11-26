import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon';

/**
 * Slide-over Side Sheet Drawer matching FigCraft `Drawer/SideSheet/AddEmployee` (1557):
 * width 440px, rounded-l-2xl (16px), 1px border-zinc-200, Elevation MD, 300ms ease-out.
 */
@Component({
  selector: 'mnk-drawer',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-40 flex justify-end">
        <div
          (click)="closed.emit()"
          aria-hidden="true"
          class="fixed inset-0 bg-zinc-950/50 transition-opacity duration-300 motion-reduce:transition-none"
        ></div>

        <aside
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
          class="relative z-10 flex h-full w-full max-w-[440px] flex-col border-l border-zinc-200 bg-white shadow-[var(--shadow-md)] sm:rounded-l-2xl"
        >
          <header class="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-6">
            <div>
              <h2 class="text-lg font-medium text-zinc-950">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="text-xs text-zinc-500">{{ subtitle() }}</p>
              }
            </div>

            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Tutup panel"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon name="times" size="md" />
            </button>
          </header>

          <div class="flex-1 overflow-y-auto p-6">
            <ng-content />
          </div>
        </aside>
      </div>
    }
  `,
})
export class DrawerComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly closed = output<void>();

  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
