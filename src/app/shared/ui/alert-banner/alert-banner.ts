import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, MonerikIconName } from '../icon/icon';

export type AlertBannerTone = 'warning' | 'danger' | 'info' | 'success';

const BANNER_META: Record<
  AlertBannerTone,
  { containerClass: string; icon: MonerikIconName; role: 'alert' | 'status' }
> = {
  warning: {
    containerClass: 'border-amber-200 bg-amber-50 text-amber-700',
    icon: 'exclamation-triangle',
    role: 'status',
  },
  danger: {
    containerClass: 'border-red-200 bg-red-50 text-red-700',
    icon: 'exclamation-circle',
    role: 'alert',
  },
  info: {
    containerClass: 'border-blue-200 bg-blue-50 text-blue-700',
    icon: 'info-circle',
    role: 'status',
  },
  success: {
    containerClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: 'check-circle',
    role: 'status',
  },
};

/**
 * Inline alert banner matching FigCraft `AlertBanner/Warning|Danger|Info/Inline` (1509).
 */
@Component({
  selector: 'mnk-alert-banner',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    <div
      [attr.role]="meta().role"
      [class]="meta().containerClass"
      class="flex items-start gap-2.5 rounded-lg border px-4 py-3 text-[13px] leading-[18px]"
    >
      <mnk-icon [name]="meta().icon" size="sm" class="mt-0.5" />
      <div class="min-w-0 flex-1">
        @if (title()) {
          <p class="font-medium">{{ title() }}</p>
        }
        <p [class.mt-0.5]="!!title()">{{ message() }}</p>
        <ng-content />
      </div>
    </div>
  `,
})
export class AlertBannerComponent {
  readonly tone = input<AlertBannerTone>('info');
  readonly title = input<string>('');
  readonly message = input.required<string>();

  protected readonly meta = computed(() => BANNER_META[this.tone()]);
}
