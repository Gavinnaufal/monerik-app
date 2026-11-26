import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon';

/**
 * Pagination bar matching FigCraft `Pagination/Default` (1479) & `PayrollDataTable/PaginationFooter` (1603).
 */
@Component({
  selector: 'mnk-pagination',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-start justify-between gap-3 border-t border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:px-6">
      <p class="text-xs text-zinc-600 tabular-nums">
        Menampilkan <span class="font-medium text-zinc-950">{{ rangeStart() }}–{{ rangeEnd() }}</span> dari
        <span class="font-medium text-zinc-950">{{ totalItems() }}</span> {{ itemLabel() }}
      </p>

      @if (totalPages() > 1) {
        <nav aria-label="Paginasi tabel" class="flex items-center gap-1.5">
          <button
            type="button"
            [disabled]="currentPage() <= 1"
            (click)="pageChange.emit(currentPage() - 1)"
            aria-label="Halaman sebelumnya"
            class="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <mnk-icon name="chevron-left" size="xs" />
            <span>Seb.</span>
          </button>

          @for (p of pages(); track p) {
            <button
              type="button"
              (click)="pageChange.emit(p)"
              [attr.aria-current]="p === currentPage() ? 'page' : null"
              [class]="
                p === currentPage()
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-200 bg-white text-zinc-950 hover:bg-zinc-100'
              "
              class="inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-[13px] font-medium tabular-nums transition-colors"
            >
              {{ p }}
            </button>
          }

          <button
            type="button"
            [disabled]="currentPage() >= totalPages()"
            (click)="pageChange.emit(currentPage() + 1)"
            aria-label="Halaman berikutnya"
            class="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Ber.</span>
            <mnk-icon name="chevron-right" size="xs" />
          </button>
        </nav>
      }
    </div>
  `,
})
export class PaginationComponent {
  readonly totalItems = input.required<number>();
  readonly pageSize = input<number>(10);
  readonly currentPage = input.required<number>();
  readonly itemLabel = input<string>('data');
  readonly pageChange = output<number>();

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))),
  );

  protected readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() =>
    Math.min(this.totalItems(), this.currentPage() * this.pageSize()),
  );

  protected readonly pages = computed(() => {
    const total = this.totalPages();
    const cur = this.currentPage();
    const result: number[] = [];
    const start = Math.max(1, cur - 2);
    const end = Math.min(total, start + 4);
    for (let i = start; i <= end; i++) {
      result.push(i);
    }
    return result;
  });
}
