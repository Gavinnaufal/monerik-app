import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, MonerikIconName } from '../icon/icon';

export type MonerikStatus =
  | 'draft'
  | 'processed'
  | 'paid'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'suspended'
  | 'inactive';

const STATUS_META: Record<
  MonerikStatus,
  { label: string; badgeClass: string; iconClass: string; icon: MonerikIconName }
> = {
  paid: {
    label: 'Paid',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    iconClass: 'text-emerald-600',
    icon: 'check-circle',
  },
  approved: {
    label: 'Disetujui',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    iconClass: 'text-emerald-600',
    icon: 'check-circle',
  },
  processed: {
    label: 'Diproses',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    iconClass: 'text-emerald-600',
    icon: 'check-circle',
  },
  active: {
    label: 'Aktif',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    iconClass: 'text-emerald-600',
    icon: 'check-circle',
  },
  draft: {
    label: 'Draft',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
    iconClass: 'text-amber-600',
    icon: 'file-edit',
  },
  pending: {
    label: 'Pending',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
    iconClass: 'text-amber-600',
    icon: 'clock',
  },
  rejected: {
    label: 'Ditolak',
    badgeClass: 'border-red-200 bg-red-50 text-red-700',
    iconClass: 'text-red-600',
    icon: 'times-circle',
  },
  suspended: {
    label: 'Suspended',
    badgeClass: 'border-red-200 bg-zinc-100 text-red-700',
    iconClass: 'text-red-600',
    icon: 'ban',
  },
  inactive: {
    label: 'Nonaktif',
    badgeClass: 'border-zinc-200 bg-zinc-100 text-zinc-700',
    iconClass: 'text-zinc-500',
    icon: 'ban',
  },
};

/**
 * Accessible Status Chip (icon + label, 28px height, rounded-full)
 * matching FigCraft `Patterns/StatusChips/Container` (1579).
 */
@Component({
  selector: 'mnk-status-chip',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex',
  },
  template: `
    <span
      [class]="resolvedClass()"
      class="inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap"
    >
      <mnk-icon [name]="meta().icon" size="sm" [class]="resolvedIconClass()" />
      <span>{{ customLabel() || meta().label }}</span>
    </span>
  `,
})
export class StatusChipComponent {
  readonly status = input.required<MonerikStatus>();
  readonly customLabel = input<string>('');
  readonly solid = input<boolean>(false);

  protected readonly meta = computed(() => STATUS_META[this.status()]);

  protected readonly resolvedClass = computed(() => {
    if (this.solid() && this.status() === 'paid') {
      return 'border-emerald-600 bg-emerald-600 text-white';
    }
    return this.meta().badgeClass;
  });

  protected readonly resolvedIconClass = computed(() => {
    if (this.solid() && this.status() === 'paid') {
      return 'text-white';
    }
    return this.meta().iconClass;
  });
}
