import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Icon names mapped directly to `src/assets/icons/*.svg` matching FigCraft 04 Components icon instances.
 */
export type MonerikIconName =
  | 'angle-double-left'
  | 'angle-double-right'
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right-arrow-left'
  | 'arrow-right'
  | 'arrow-up'
  | 'ban'
  | 'bars'
  | 'bell'
  | 'box'
  | 'building-columns'
  | 'building'
  | 'calendar-clock'
  | 'calendar'
  | 'camera'
  | 'chart-bar'
  | 'chart-line'
  | 'chart-pie'
  | 'check-circle'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-up'
  | 'clock'
  | 'cog'
  | 'copy'
  | 'ellipsis-v'
  | 'envelope'
  | 'exclamation-circle'
  | 'exclamation-triangle'
  | 'external-link'
  | 'eye-slash'
  | 'eye'
  | 'file-check'
  | 'file-edit'
  | 'file-export'
  | 'file-pdf'
  | 'filter'
  | 'history'
  | 'info-circle'
  | 'lock'
  | 'map-marker'
  | 'money-bill'
  | 'pencil'
  | 'phone'
  | 'plus'
  | 'print'
  | 'question-circle'
  | 'receipt'
  | 'refresh'
  | 'search'
  | 'shield'
  | 'sign-out'
  | 'sitemap'
  | 'sort-alt'
  | 'spinner'
  | 'th-large'
  | 'times-circle'
  | 'times'
  | 'trash'
  | 'upload'
  | 'user'
  | 'users'
  | 'wallet';

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

/**
 * Renders SVG icons from `assets/icons/` using CSS mask so `currentColor` matches FigCraft tokens.
 */
@Component({
  selector: 'mnk-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex shrink-0 items-center justify-center',
    'aria-hidden': 'true',
  },
  template: `
    <span
      [class]="sizeClass()"
      [class.animate-spin]="spin()"
      [style.maskImage]="maskUrl()"
      [style.webkitMaskImage]="maskUrl()"
      class="inline-block bg-current [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain] [-webkit-mask-position:center] [-webkit-mask-repeat:no-repeat] [-webkit-mask-size:contain]"
    ></span>
  `,
})
export class IconComponent {
  readonly name = input.required<MonerikIconName>();
  readonly size = input<'xs' | 'sm' | 'md' | 'lg'>('sm');
  readonly spin = input<boolean>(false);

  protected readonly sizeClass = computed(() => SIZE_CLASSES[this.size()]);
  protected readonly maskUrl = computed(() => `url('/assets/icons/${this.name()}.svg')`);
}
