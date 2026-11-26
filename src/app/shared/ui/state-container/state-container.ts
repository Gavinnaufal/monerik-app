import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EmptyStateComponent } from '../empty-state/empty-state';
import { ErrorStateComponent } from '../error-state/error-state';
import { LoadingSkeletonComponent, SkeletonVariant } from '../loading-skeleton/loading-skeleton';

export type ScreenDataState = 'loading' | 'empty' | 'error' | 'ready';

/**
 * Unified declarative wrapper guaranteeing every data view supports
 * Loading Skeleton, Empty State + CTA, Error State + Coba Lagi, and Ready content.
 */
@Component({
  selector: 'mnk-state-container',
  imports: [LoadingSkeletonComponent, EmptyStateComponent, ErrorStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
  template: `
    @switch (state()) {
      @case ('loading') {
        <mnk-loading-skeleton [variant]="skeletonVariant()" [count]="skeletonCount()" />
      }
      @case ('error') {
        <mnk-error-state
          [title]="errorTitle()"
          [message]="errorMessage()"
          [retrying]="retrying()"
          (retry)="retry.emit()"
        />
      }
      @case ('empty') {
        <mnk-empty-state
          [title]="emptyTitle()"
          [description]="emptyDescription()"
          [ctaLabel]="emptyCtaLabel()"
          [illustration]="emptyIllustration()"
          (action)="emptyAction.emit()"
        />
      }
      @default {
        <ng-content />
      }
    }
  `,
})
export class StateContainerComponent {
  readonly state = input<ScreenDataState>('ready');

  readonly skeletonVariant = input<SkeletonVariant>('table');
  readonly skeletonCount = input<number>(4);

  readonly emptyTitle = input<string>('Belum ada data');
  readonly emptyDescription = input<string>('Tambahkan data pertama untuk mulai menggunakan modul ini.');
  readonly emptyCtaLabel = input<string>('');
  readonly emptyIllustration = input<string>('assets/illustrations/illust-empty-employees.svg');

  readonly errorTitle = input<string>('Gagal memuat data');
  readonly errorMessage = input<string>(
    'Terjadi kendala saat mengambil data dari Supabase. Silakan coba lagi.',
  );
  readonly retrying = input<boolean>(false);

  readonly retry = output<void>();
  readonly emptyAction = output<void>();
}
