import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'kpi' | 'table' | 'card' | 'profile';

/**
 * Animated loading placeholder matching Monerik card, KPI, and table proportions.
 */
@Component({
  selector: 'mnk-loading-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.aria-busy]': 'true',
    '[attr.aria-label]': 'ariaLabel()',
  },
  template: `
    @switch (variant()) {
      @case ('kpi') {
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (item of itemRange(); track item) {
            <div class="rounded-xl border border-zinc-200 bg-white p-6">
              <div class="h-3.5 w-28 animate-pulse rounded bg-zinc-200"></div>
              <div class="mt-4 h-9 w-44 animate-pulse rounded bg-zinc-200"></div>
              <div class="mt-4 h-3 w-32 animate-pulse rounded bg-zinc-100"></div>
            </div>
          }
        </div>
      }
      @case ('card') {
        <div class="space-y-4">
          @for (item of itemRange(); track item) {
            <div class="rounded-xl border border-zinc-200 bg-white p-6">
              <div class="flex items-center justify-between gap-4">
                <div class="space-y-2">
                  <div class="h-4 w-40 animate-pulse rounded bg-zinc-200"></div>
                  <div class="h-3 w-28 animate-pulse rounded bg-zinc-100"></div>
                </div>
                <div class="h-7 w-24 animate-pulse rounded-full bg-zinc-100"></div>
              </div>
              <div class="mt-6 h-8 w-48 animate-pulse rounded bg-zinc-200"></div>
            </div>
          }
        </div>
      }
      @case ('profile') {
        <div class="rounded-xl border border-zinc-200 bg-white p-6 space-y-6">
          <div class="flex items-center gap-4">
            <div class="h-12 w-12 animate-pulse rounded-full bg-zinc-200"></div>
            <div class="space-y-2">
              <div class="h-4 w-44 animate-pulse rounded bg-zinc-200"></div>
              <div class="h-3 w-32 animate-pulse rounded bg-zinc-100"></div>
            </div>
          </div>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            @for (item of itemRange(); track item) {
              <div class="space-y-2 rounded-lg border border-zinc-100 p-4">
                <div class="h-3 w-24 animate-pulse rounded bg-zinc-100"></div>
                <div class="h-4 w-36 animate-pulse rounded bg-zinc-200"></div>
              </div>
            }
          </div>
        </div>
      }
      @default {
        <div class="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div class="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-6 py-4">
            <div class="h-4 w-40 animate-pulse rounded bg-zinc-200"></div>
            <div class="h-8 w-28 animate-pulse rounded-lg bg-zinc-200"></div>
          </div>
          <div class="divide-y divide-zinc-200">
            @for (item of itemRange(); track item) {
              <div class="grid grid-cols-4 items-center gap-4 px-6 py-4">
                <div class="h-4 w-32 animate-pulse rounded bg-zinc-200"></div>
                <div class="h-4 w-24 animate-pulse rounded bg-zinc-100"></div>
                <div class="h-6 w-20 animate-pulse rounded-full bg-zinc-100"></div>
                <div class="ml-auto h-4 w-28 animate-pulse rounded bg-zinc-200"></div>
              </div>
            }
          </div>
        </div>
      }
    }
  `,
})
export class LoadingSkeletonComponent {
  readonly variant = input<SkeletonVariant>('table');
  readonly count = input<number>(4);
  readonly ariaLabel = input<string>('Memuat data');

  protected readonly itemRange = computed(() =>
    Array.from({ length: Math.max(1, this.count()) }, (_, index) => index),
  );
}
