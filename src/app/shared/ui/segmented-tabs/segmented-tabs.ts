import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface SegmentedTabItem<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Segmented Control Tabs matching FigCraft `SegmentedControl/Tabs/Default` (1479).
 */
@Component({
  selector: 'mnk-segmented-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex max-w-full',
  },
  template: `
    <div
      role="tablist"
      [attr.aria-label]="ariaLabel()"
      class="inline-flex h-10 max-w-full flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1"
    >
      @for (item of items(); track item.value) {
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="activeValue() === item.value"
          (click)="valueChange.emit(item.value)"
          [class]="
            activeValue() === item.value
              ? 'border border-zinc-200 bg-white text-zinc-950 font-medium'
              : 'border border-transparent bg-transparent text-zinc-600 hover:text-zinc-950'
          "
          class="inline-flex h-8 items-center justify-center rounded-md px-3 text-[13px] transition-colors whitespace-nowrap"
        >
          {{ item.label }}
        </button>
      }
    </div>
  `,
})
export class SegmentedTabsComponent<T extends string = string> {
  readonly items = input.required<readonly SegmentedTabItem<T>[]>();
  readonly activeValue = input.required<T>();
  readonly ariaLabel = input<string>('Filter tab');
  readonly valueChange = output<T>();
}
