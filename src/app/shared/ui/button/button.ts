import { computed, Directive, input } from '@angular/core';

export type MonerikButtonVariant =
  | 'primary'
  | 'secondary'
  | 'destructive'
  | 'destructiveSoft'
  | 'brandApprove'
  | 'ghost'
  | 'link';

export type MonerikButtonSize = 'sm' | 'md' | 'lg' | 'icon44';

const VARIANT_CLASSES: Record<MonerikButtonVariant, string> = {
  primary:
    'border border-transparent bg-zinc-950 text-white hover:bg-zinc-800 active:bg-zinc-900 disabled:bg-zinc-200 disabled:text-zinc-500',
  secondary:
    'border border-zinc-200 bg-white text-zinc-950 hover:border-zinc-300 hover:bg-zinc-100 disabled:bg-zinc-50 disabled:text-zinc-400',
  destructive:
    'border border-transparent bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300 disabled:text-white',
  destructiveSoft:
    'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-60',
  brandApprove:
    'border border-transparent bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-300 disabled:text-white',
  ghost:
    'border border-transparent bg-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-50',
  link: 'border border-transparent bg-transparent text-emerald-700 hover:underline disabled:opacity-50',
};

const SIZE_CLASSES: Record<MonerikButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-[13px] rounded-lg gap-2',
  lg: 'h-12 px-5 text-sm sm:text-base rounded-lg gap-2',
  icon44: 'h-11 w-11 p-0 rounded-lg',
};

/**
 * FigCraft `Components/Atoms/Buttons/StateMatrixCard` (1340) + `AtomsAndSizesCard` (3199).
 * Apply `[mnkBtn]` to native `<button>` or `<a routerLink>` elements for uniform sizing and variants.
 */
@Directive({
  selector: 'button[mnkBtn], a[mnkBtn]',
  host: {
    '[class]': 'computedClass()',
  },
})
export class ButtonDirective {
  readonly mnkBtn = input<MonerikButtonVariant | ''>('primary');
  readonly size = input<MonerikButtonSize>('md');
  readonly block = input<boolean>(false);

  protected readonly computedClass = computed(() => {
    const variant: MonerikButtonVariant = this.mnkBtn() || 'primary';
    const base =
      'inline-flex shrink-0 items-center justify-center font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed';
    const widthClass = this.block() ? 'w-full' : '';
    return `${base} ${SIZE_CLASSES[this.size()]} ${VARIANT_CLASSES[variant]} ${widthClass}`.trim();
  });
}
