import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from '../button/button';
import { IconComponent } from '../icon/icon';

/**
 * Empty state card matching FigCraft `EmptyState/Default/WithCTA` (1520):
 * bg-zinc-50 (#FAFAFA), border-zinc-200, 160x128 illustration, primary Obsidian CTA with plus icon.
 */
@Component({
  selector: 'mnk-empty-state',
  imports: [NgOptimizedImage, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <section
      class="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-10 text-center"
      aria-live="polite"
    >
      <img
        [ngSrc]="illustration()"
        [alt]="illustrationAlt()"
        width="160"
        height="128"
        class="h-32 w-40 object-contain"
      />
      <h2 class="mt-4 text-base font-medium text-zinc-950">
        {{ title() }}
      </h2>
      <p class="mt-1.5 max-w-md text-[13px] leading-[18px] text-zinc-600">
        {{ description() }}
      </p>
      @if (ctaLabel()) {
        <button
          type="button"
          mnkBtn="primary"
          (click)="action.emit()"
          class="mt-5"
        >
          <mnk-icon name="plus" size="sm" />
          <span>{{ ctaLabel() }}</span>
        </button>
      }
    </section>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly ctaLabel = input<string>('');
  readonly illustration = input<string>('assets/illustrations/illust-empty-employees.svg');
  readonly illustrationAlt = input<string>('Ilustrasi kondisi data kosong');
  readonly action = output<void>();
}
