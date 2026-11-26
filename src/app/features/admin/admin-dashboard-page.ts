import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AdminDashboardKpi } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import { CompanyAdminDataService } from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { formatPeriodId, formatRupiah } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { ToastService } from '../../shared/ui/toast/toast.service';

interface MonthlyTrendBar {
  label: string;
  amount: number;
  heightPct: number;
  isLatest: boolean;
}

interface DepartmentCostBar {
  name: string;
  totalSalary: number;
  pct: number;
  headcount: number;
}

/**
 * AdminDashboardPageComponent (/admin/dashboard) — FigCraft `Admin/Dashboard/Default - Desktop` (8045).
 * Reads pre-aggregated metrics exclusively via Supabase RPC `get_admin_dashboard_kpi`.
 */
@Component({
  selector: 'mnk-admin-dashboard-page',
  imports: [RouterLink, ButtonDirective, IconComponent, StateContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 class="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
            Ringkasan Penggajian &mdash; {{ periodLabel() }}
          </h1>
          <p class="mt-1 text-sm text-zinc-600">
            Ringkasan beban gaji bulanan, klaim reimbursement, dan kuota karyawan perusahaan Anda.
          </p>
        </div>

        <a routerLink="/admin/payroll" mnkBtn="primary" size="md">
          <mnk-icon name="plus" size="sm" />
          <span>Buat Siklus Gaji</span>
        </a>
      </div>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="kpi"
        [skeletonCount]="3"
        emptyTitle="Belum ada data payroll perusahaan"
        emptyDescription="Tambahkan karyawan pertama atau buat siklus payroll bulanan untuk melihat ringkasan analitik."
        emptyCtaLabel="Tambah Karyawan Pertama"
        emptyIllustration="assets/illustrations/illust-empty-payslips.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="goToEmployees()"
        (retry)="loadDashboard(true)"
      >
        @if (kpi(); as data) {
          <div class="space-y-6">
            <!-- KPI Row (2 Primary KPI Cards matching FigCraft 8045) -->
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
              <article class="rounded-xl border border-zinc-200 bg-white p-6">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                  TOTAL PAYROLL BULAN INI
                </p>
                <p class="mt-3 font-mono tabular-nums text-3xl font-semibold text-zinc-950">
                  {{ formatRupiah(data.current_total) }}
                </p>
                <p class="mt-3 text-xs font-medium text-emerald-700">
                  Periode {{ periodLabel() }} &bull; Bulan lalu {{ formatRupiah(data.previous_total) }}
                </p>
              </article>

              <article class="rounded-xl border border-zinc-200 bg-white p-6">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                  KLAIM REIMBURSEMENT MENUNGGU
                </p>
                <p class="mt-3 font-mono tabular-nums text-3xl font-semibold text-zinc-950">
                  {{ data.pending_claims }} Klaim PENDING
                </p>
                <div class="mt-3 flex items-center justify-between gap-2 text-xs">
                  <span class="text-zinc-600">Menunggu verifikasi struk HR</span>
                  <a routerLink="/admin/reimbursements" class="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline">
                    <span>Verifikasi Sekarang</span>
                    <mnk-icon name="arrow-right" size="xs" />
                  </a>
                </div>
              </article>
            </div>

            <!-- Charts Row (Monthly Trend 6M & Department Cost FR-5.2) -->
            <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <!-- Chart 1: Monthly Trend 6M -->
              <article class="rounded-xl border border-zinc-200 bg-white p-6">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-base font-semibold text-zinc-950">
                    Tren Beban Payroll 6 Bulan
                  </h2>
                  <span class="text-xs text-zinc-500">Total Net (IDR)</span>
                </div>

                @if (trendBars().length === 0) {
                  <div class="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-6 text-center">
                    <p class="text-sm font-medium text-zinc-950">
                      Belum ada histori siklus gaji untuk ditampilkan di grafik
                    </p>
                  </div>
                } @else {
                  <div class="mt-4 flex h-48 items-end justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 pt-6 pb-3">
                    @for (bar of trendBars(); track bar.label) {
                      <div class="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <span class="font-mono tabular-nums text-[10px] font-medium text-zinc-600">
                          {{ formatCompactMillions(bar.amount) }}
                        </span>
                        <div class="flex w-full flex-1 items-end justify-center">
                          <div
                            [style.height.%]="bar.heightPct"
                            [class]="bar.isLatest ? 'bg-emerald-600' : 'bg-zinc-950'"
                            class="w-full max-w-10 rounded-t-md transition-all"
                            [attr.aria-label]="bar.label + ': ' + formatRupiah(bar.amount)"
                          ></div>
                        </div>
                        <span class="text-[11px] font-medium text-zinc-600">{{ bar.label }}</span>
                      </div>
                    }
                  </div>
                }
              </article>

              <!-- Chart 2: Department Cost Breakdown -->
              <article class="rounded-xl border border-zinc-200 bg-white p-6">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-base font-semibold text-zinc-950">
                    Proporsi Beban Gaji per Departemen
                  </h2>
                  <span class="text-xs text-zinc-500">Agregat RPC Server</span>
                </div>

                @if (departmentCosts().length === 0) {
                  <div class="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-6 text-center">
                    <p class="text-sm font-medium text-zinc-950">Belum ada karyawan aktif</p>
                    <p class="mt-1 text-xs text-zinc-600">
                      Tambahkan karyawan dan departemen untuk melihat distribusi beban gaji.
                    </p>
                  </div>
                } @else {
                  <div class="mt-4 space-y-3.5">
                    @for (dept of departmentCosts(); track dept.name) {
                      <div>
                        <div class="flex items-center justify-between gap-2 text-xs">
                          <span class="font-medium text-zinc-950">
                            {{ dept.name }} <span class="text-zinc-500">({{ dept.headcount }} org)</span>
                          </span>
                          <span class="font-mono tabular-nums font-medium text-zinc-950">
                            {{ formatRupiah(dept.totalSalary) }} ({{ dept.pct }}%)
                          </span>
                        </div>
                        <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                          <div
                            class="h-full rounded-full bg-emerald-600"
                            [style.width.%]="dept.pct"
                          ></div>
                        </div>
                      </div>
                    }
                  </div>
                }
              </article>
            </div>

            <!-- Plan & Employee Quota Card (matching FigCraft 8152) -->
            <article class="flex flex-col justify-between gap-6 rounded-xl border border-zinc-200 bg-white p-6 md:flex-row md:items-center">
              <div class="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p class="text-xs font-medium text-zinc-600">Tipe Plan Perusahaan</p>
                  <p class="mt-1 text-2xl font-semibold text-zinc-950 capitalize">
                    {{ companyPlanLabel() }}
                  </p>
                </div>
                <div>
                  <p class="text-xs font-medium text-zinc-600">Kuota Karyawan</p>
                  <p class="mt-1 font-mono tabular-nums text-2xl font-semibold text-zinc-950">
                    {{ data.employee_count }} / {{ maxEmployeesLabel() }}
                  </p>
                </div>
                <div>
                  <p class="text-xs font-medium text-zinc-600">Jumlah Departemen</p>
                  <p class="mt-1 font-mono tabular-nums text-2xl font-semibold text-zinc-950">
                    {{ departmentCount() }}
                  </p>
                </div>
              </div>

              <a routerLink="/admin/settings" mnkBtn="secondary" size="md">
                Kelola Profil &amp; Divisi
              </a>
            </article>
          </div>
        }
      </mnk-state-container>
    </div>
  `,
})
export class AdminDashboardPageComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  private readonly now = new Date();
  protected readonly targetMonth = this.now.getMonth() + 1;
  protected readonly targetYear = this.now.getFullYear();

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat ringkasan payroll perusahaan.');

  protected readonly kpi = signal<AdminDashboardKpi | null>(null);
  protected readonly departmentCount = signal(0);

  protected readonly formatRupiah = formatRupiah;

  protected readonly periodLabel = computed(() =>
    formatPeriodId(this.targetMonth, this.targetYear),
  );

  protected readonly companyPlanLabel = computed(() => {
    const plan = this.kpi()?.plan ?? this.authService.company()?.plan ?? 'starter';
    return plan === 'starter' ? 'Starter Plan' : plan === 'pro' ? 'Pro Plan' : 'Enterprise Plan';
  });

  protected readonly maxEmployeesLabel = computed(() => {
    const data = this.kpi();
    if (!data) return '15 Kuota';
    return data.plan === 'starter' ? `${data.quota} Kuota` : 'Tanpa Batas';
  });

  protected readonly trendBars = computed<MonthlyTrendBar[]>(() => {
    const trend = this.kpi()?.trend_6m ?? [];
    if (trend.length === 0) return [];
    const maxVal = Math.max(...trend.map((r) => r.total), 1);
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return trend.map((pt, idx) => ({
      label: `${shortMonths[pt.month - 1] ?? pt.month} '${String(pt.year).slice(-2)}`,
      amount: pt.total,
      heightPct: pt.total > 0 ? Math.max(12, Math.round((pt.total / maxVal) * 100)) : 4,
      isLatest: idx === trend.length - 1,
    }));
  });

  protected readonly departmentCosts = computed<DepartmentCostBar[]>(() => {
    const list = this.kpi()?.dept_cost ?? [];
    if (list.length === 0) return [];
    const maxDept = Math.max(...list.map((d) => d.total), 1);
    return list.map((d) => ({
      name: d.department,
      totalSalary: d.total,
      headcount: d.employee_count,
      pct: Math.round((d.total / maxDept) * 100),
    }));
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Admin', route: '/admin/dashboard' }, { label: 'Dashboard' }],
      'Dashboard',
      { label: 'Buat Siklus Gaji', route: '/admin/payroll', icon: 'plus' },
    );
    void this.loadDashboard();
  }

  protected async loadDashboard(isRetry = false): Promise<void> {
    const companyId = this.authService.profile()?.company_id;
    if (!companyId) {
      this.viewState.set('error');
      this.errorMessage.set('Identitas perusahaan (company_id) tidak ditemukan pada profil Anda.');
      return;
    }

    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const [kpiData, departments] = await Promise.all([
        this.adminData.getAdminDashboardKpi(this.targetMonth, this.targetYear),
        this.adminData.getDepartments(companyId),
      ]);

      this.kpi.set(kpiData);
      this.departmentCount.set(departments.length);
      this.layoutContext.activeEmployeeCount.set(kpiData.employee_count);
      this.layoutContext.pendingReimbursementCount.set(kpiData.pending_claims);

      const hasAnyTrend = kpiData.trend_6m.some((t) => t.total > 0);
      this.viewState.set(
        kpiData.employee_count === 0 && kpiData.current_total === 0 && !hasAnyTrend
          ? 'empty'
          : 'ready',
      );

      if (isRetry) {
        this.toastService.success('Dashboard payroll berhasil dimuat ulang.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi ke Supabase gagal.';
      this.errorMessage.set(msg);
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected formatCompactMillions(amount: number): string {
    if (amount >= 1_000_000) {
      return `${(amount / 1_000_000).toFixed(1).replace('.0', '')} jt`;
    }
    return formatRupiah(amount);
  }

  protected goToEmployees(): void {
    void this.router.navigate(['/admin/employees']);
  }
}
