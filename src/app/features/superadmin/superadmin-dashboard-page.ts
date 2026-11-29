import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GlobalSaasMetrics } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { SuperadminDataService } from '../../core/services/superadmin-data.service';
import { formatDateId } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * SuperadminDashboardPageComponent (/superadmin/dashboard) — FigCraft `Superadmin/Dashboard/GlobalOverview` (7153).
 * Consumes aggregated JSONB exclusively via RPC `get_global_saas_metrics`.
 */
@Component({
  selector: 'mnk-superadmin-dashboard-page',
  imports: [RouterLink, ButtonDirective, IconComponent, StateContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Dashboard Global SaaS Monerik
        </h1>

        <a routerLink="/superadmin/tenants" mnkBtn="primary" size="md">
          <span>Kelola Semua Tenant</span>
          <mnk-icon name="arrow-right" size="sm" />
        </a>
      </div>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="kpi"
        [skeletonCount]="4"
        emptyTitle="Belum ada perusahaan terdaftar di platform"
        emptyDescription="Perusahaan baru yang mendaftar melalui /register-company akan muncul secara otomatis di sini."
        emptyCtaLabel="Segarkan Data Global"
        emptyIllustration="assets/illustrations/illust-empty-employees.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadGlobalOverview(true)"
        (retry)="loadGlobalOverview(true)"
      >
        @if (metrics(); as data) {
          <div class="space-y-6">
            <!-- Global KPI Row (4 Cards matching FigCraft 7153: sans-serif tabular-nums) -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <article class="rounded-xl border border-zinc-200 bg-white p-5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  TOTAL PERUSAHAAN TERDAFTAR
                </p>
                <p class="fintech-number mt-2 text-2xl font-medium text-zinc-950">
                  {{ data.total_companies }} Tenant
                </p>
              </article>

              <article class="rounded-xl border border-zinc-200 bg-white p-5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  AKTIF VS DITANGGUHKAN
                </p>
                <p class="fintech-number mt-2 text-2xl font-medium text-zinc-950">
                  {{ data.active_companies }} Active / {{ data.suspended_companies }} Suspend
                </p>
              </article>

              <article class="rounded-xl border border-zinc-200 bg-white p-5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  TOTAL KARYAWAN TERKELOLA
                </p>
                <p class="fintech-number mt-2 text-2xl font-medium text-zinc-950">
                  {{ data.total_employees }} Orang
                </p>
              </article>

              <article class="rounded-xl border border-zinc-200 bg-white p-5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  PAKET PRO VS STARTER
                </p>
                <p class="fintech-number mt-2 text-xl font-medium text-emerald-700">
                  {{ data.plan_counts.pro }} Pro &bull; {{ data.plan_counts.starter }} Starter
                </p>
              </article>
            </div>

            <!-- 6-Month Registration Trend (FigCraft 7153: soft gray history + bright emerald latest 2 bars) -->
            <section class="rounded-xl border border-zinc-200 bg-white p-6">
              <div class="flex items-center justify-between gap-2">
                <h2 class="flex items-center gap-2 text-base font-medium text-zinc-950">
                  <mnk-icon name="chart-line" size="sm" class="text-zinc-700" />
                  <span>Pertumbuhan Registrasi Perusahaan Baru (6 Bulan Terakhir)</span>
                </h2>
                <span class="text-xs text-zinc-500">Agregat RPC Server</span>
              </div>

              <div class="mt-4 flex h-44 items-end justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-5 pt-6 pb-3">
                @for (bar of signupBars(); track bar.label; let idx = $index) {
                  <div class="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span
                      [class]="idx === signupBars().length - 1 ? 'text-emerald-700 font-medium' : 'text-zinc-600'"
                      class="fintech-number text-[11px]"
                    >
                      {{ bar.count }} PT
                    </span>
                    <div class="flex w-full flex-1 items-end justify-center">
                      <div
                        [style.height.%]="bar.heightPct"
                        [class]="
                          idx === signupBars().length - 1
                            ? 'bg-emerald-600'
                            : idx === signupBars().length - 2
                              ? 'bg-emerald-500'
                              : 'bg-zinc-200'
                        "
                        class="w-full max-w-10 rounded-t-md transition-all"
                      ></div>
                    </div>
                    <span class="text-[11px] font-medium text-zinc-600">{{ bar.label }}</span>
                  </div>
                }
              </div>
            </section>

            <!-- Newest Tenants & Largest Tenants Grid (FigCraft 7153) -->
            <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section class="rounded-xl border border-zinc-200 bg-white p-6">
                <h2 class="flex items-center gap-2 text-base font-medium text-zinc-950">
                  <mnk-icon name="building" size="sm" class="text-zinc-700" />
                  <span>Perusahaan Baru Bergabung</span>
                </h2>
                <div class="mt-4 space-y-2.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  @for (t of data.recent_companies; track t.id) {
                    <div class="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3">
                      <div class="min-w-0">
                        <p class="truncate text-sm font-medium text-zinc-950">{{ t.name }}</p>
                        <p class="text-xs text-zinc-500">
                          {{ formatDate(t.created_at) }} &bull; Paket {{ t.plan }}
                        </p>
                      </div>
                      <span class="fintech-number text-xs font-medium text-zinc-700">
                        {{ t.employee_count }} org
                      </span>
                    </div>
                  }
                </div>
              </section>

              <section class="rounded-xl border border-zinc-200 bg-white p-6">
                <h2 class="flex items-center gap-2 text-base font-medium text-zinc-950">
                  <mnk-icon name="chart-bar" size="sm" class="text-zinc-700" />
                  <span>Perusahaan Terbesar Saat Ini</span>
                </h2>
                <div class="mt-4 space-y-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                  @for (t of data.largest_companies; track t.id) {
                    <div>
                      <div class="flex items-center justify-between gap-2 text-xs">
                        <span class="truncate font-medium text-zinc-950">{{ t.name }}</span>
                        <span class="fintech-number font-medium text-zinc-700">
                          {{ t.employee_count }} karyawan
                        </span>
                      </div>
                      <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                        <div
                          class="h-full rounded-full bg-emerald-600"
                          [style.width.%]="barWidth(t.employee_count)"
                        ></div>
                      </div>
                    </div>
                  }
                </div>
              </section>
            </div>
          </div>
        }
      </mnk-state-container>
    </div>
  `,
})
export class SuperadminDashboardPageComponent implements OnInit {
  private readonly authService = inject(AuthService, { optional: true });
  private readonly layoutContext = inject(LayoutContextService);
  private readonly superadminData = inject(SuperadminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly formatDate = formatDateId;

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat dashboard global SaaS.');
  protected readonly metrics = signal<GlobalSaasMetrics | null>(null);

  protected readonly maxEmpInList = computed(() =>
    Math.max(...(this.metrics()?.largest_companies ?? []).map((t) => t.employee_count), 1),
  );

  protected readonly signupBars = computed(() => {
    const signups = this.metrics()?.signups_6m ?? [];
    const maxCount = Math.max(...signups.map((s) => s.count), 1);
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return signups.map((s) => ({
      label: `${shortMonths[s.month - 1] ?? s.month} '${String(s.year).slice(-2)}`,
      count: s.count,
      heightPct: s.count > 0 ? Math.max(14, Math.round((s.count / maxCount) * 100)) : 4,
    }));
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadGlobalOverview();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Superadmin', route: '/superadmin/dashboard' }, { label: 'Dashboard Global' }],
      'Dashboard Global',
      null,
    );
    this.reloadTracker.markInit(this.authService?.profile()?.id ?? null);
    void this.loadGlobalOverview();
  }

  protected async loadGlobalOverview(isRetry = false): Promise<void> {
    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      if (this.authService) {
        const profile =
          getMatchedProfileSnapshot(this.authService) ??
          (await resolveAuthProfileForPage(this.authService));
        this.reloadTracker.markLoaded(profile?.id ?? null);
        if (!profile?.id) {
          this.viewState.set('error');
          this.errorMessage.set('Sesi superadmin belum ditemukan.');
          return;
        }
      }

      const data = await this.superadminData.getGlobalSaasMetrics();
      this.metrics.set(data);
      this.viewState.set(data.total_companies === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Statistik global SaaS berhasil diperbarui.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal menjalankan RPC get_global_saas_metrics.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected barWidth(count: number): number {
    return Math.max(8, Math.round((count / this.maxEmpInList()) * 100));
  }
}
