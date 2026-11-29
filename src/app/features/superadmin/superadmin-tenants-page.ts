import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { PlanTier, TenantOverviewRow } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { SuperadminDataService } from '../../core/services/superadmin-data.service';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ConfirmDialogComponent } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { PaginationComponent } from '../../shared/ui/pagination/pagination';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * SuperadminTenantsPageComponent (/superadmin/tenants) — FigCraft:
 * `Superadmin/Tenants/List - Desktop` (2843) & `ConfirmSuspendAndQuota - Desktop` (2898).
 * Reads overview via RPC `get_tenants_overview` and mutates via `set_tenant_status` / `set_tenant_plan`.
 */
@Component({
  selector: 'mnk-superadmin-tenants-page',
  imports: [
    ButtonDirective,
    IconComponent,
    StateContainerComponent,
    StatusChipComponent,
    ConfirmDialogComponent,
    ModalComponent,
    PaginationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Manajemen Tenant &amp; Kuota
        </h1>

        <button type="button" mnkBtn="secondary" size="md" (click)="exportTenantsCsv()">
          <mnk-icon name="file-export" size="sm" />
          <span>Ekspor CSV</span>
        </button>
      </div>

      <!-- KPI Summary Row -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article class="rounded-xl border border-zinc-200 bg-white p-4">
          <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
            TOTAL PERUSAHAAN
          </p>
          <p class="fintech-number mt-1 text-xl font-medium text-zinc-950">
            {{ tenants().length }} Tenant
          </p>
        </article>
        <article class="rounded-xl border border-zinc-200 bg-white p-4">
          <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
            OPERASIONAL (ACTIVE)
          </p>
          <p class="fintech-number mt-1 text-xl font-medium text-zinc-950">
            {{ activeCount() }} Active
          </p>
        </article>
        <article class="rounded-xl border border-zinc-200 bg-white p-4">
          <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
            DITANGGUHKAN (SUSPENDED)
          </p>
          <p class="fintech-number mt-1 text-xl font-medium text-red-700">
            {{ suspendedCount() }} Suspended
          </p>
        </article>
        <article class="rounded-xl border border-zinc-200 bg-white p-4">
          <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
            DISTRIBUSI PAKET
          </p>
          <p class="fintech-number mt-1 text-xl font-medium text-zinc-950">
            {{ proCount() }} Pro &middot; {{ starterCount() }} Starter
          </p>
        </article>
      </div>

      <!-- Search & Filter Bar (FigCraft 2843: standalone borderless row) -->
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative min-w-[240px] flex-1">
          <mnk-icon
            name="search"
            size="sm"
            class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="search"
            [value]="searchQuery()"
            (input)="onSearch($event)"
            placeholder="Cari nama perusahaan atau bidang usaha..."
            aria-label="Cari tenant"
            class="h-10 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            (click)="statusFilter.set('all'); currentPage.set(1)"
            [class]="statusFilter() === 'all' ? 'bg-zinc-950 text-white' : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'"
            class="h-9 rounded-lg px-3 text-xs font-medium transition-colors"
          >
            Semua ({{ tenants().length }})
          </button>
          <button
            type="button"
            (click)="statusFilter.set('active'); currentPage.set(1)"
            [class]="statusFilter() === 'active' ? 'bg-emerald-600 text-white' : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'"
            class="h-9 rounded-lg px-3 text-xs font-medium transition-colors"
          >
            Active ({{ activeCount() }})
          </button>
          <button
            type="button"
            (click)="statusFilter.set('suspended'); currentPage.set(1)"
            [class]="statusFilter() === 'suspended' ? 'bg-red-700 text-white' : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'"
            class="h-9 rounded-lg px-3 text-xs font-medium transition-colors"
          >
            Suspended ({{ suspendedCount() }})
          </button>
        </div>

        <select
          [value]="planFilter()"
          (change)="onPlanFilter($event)"
          aria-label="Filter paket langganan"
          class="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-950 focus:border-emerald-600 focus:outline-none"
        >
          <option value="all">Paket: Semua Langganan</option>
          <option value="starter">Starter</option>
          <option value="pro">Pro</option>
          <option value="enterprise">Enterprise</option>
        </select>
      </div>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="table"
        [skeletonCount]="5"
        emptyTitle="Belum ada tenant terdaftar"
        emptyDescription="Perusahaan baru yang mendaftar akan tampil di tabel kontrol Superadmin ini."
        emptyCtaLabel="Segarkan Daftar Tenant"
        emptyIllustration="assets/illustrations/illust-empty-employees.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadTenants(true)"
        (retry)="loadTenants(true)"
      >
        <div class="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead class="bg-zinc-50 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                <tr>
                  <th scope="col" class="px-4 py-3 sm:px-6">Perusahaan &amp; ID</th>
                  <th scope="col" class="px-4 py-3">Paket Langganan</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3">Kuota Karyawan</th>
                  <th scope="col" class="px-4 py-3 text-right sm:px-6">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-200 bg-white">
                @for (tenant of pagedTenants(); track tenant.id) {
                  <tr class="hover:bg-zinc-50">
                    <td class="px-4 py-4 sm:px-6">
                      <p class="font-medium text-zinc-950">{{ tenant.name }}</p>
                      <p class="mt-0.5 text-xs text-zinc-500">
                        <span class="font-mono">{{ tenant.id.slice(0, 8).toUpperCase() }}</span>
                        &middot; {{ tenant.industry || 'Umum' }}
                      </p>
                    </td>
                    <td class="px-4 py-4">
                      <span class="text-sm font-medium text-zinc-950 capitalize">
                        {{ tenant.plan }}
                      </span>
                    </td>
                    <td class="px-4 py-4">
                      <mnk-status-chip [status]="tenant.status" />
                    </td>
                    <td class="px-4 py-4">
                      @if (tenant.plan === 'starter') {
                        <p class="fintech-number text-xs font-medium text-zinc-950">
                          {{ tenant.employee_count }} / {{ tenant.max_employees }} karyawan ({{ quotaPct(tenant) }}%)
                        </p>
                        <div class="mt-1.5 h-1.5 w-44 overflow-hidden rounded-full bg-zinc-200">
                          <div
                            [class]="quotaPct(tenant) >= 100 ? 'bg-red-600' : quotaPct(tenant) >= 85 ? 'bg-amber-600' : 'bg-emerald-600'"
                            class="h-full rounded-full"
                            [style.width.%]="Math.min(100, quotaPct(tenant))"
                          ></div>
                        </div>
                      } @else {
                        <p class="fintech-number text-xs font-medium text-zinc-950">
                          {{ tenant.employee_count }} karyawan &middot; Tanpa Batas
                        </p>
                      }
                    </td>
                    <td class="px-4 py-4 text-right sm:px-6">
                      <div class="inline-flex items-center gap-2">
                        <button
                          type="button"
                          mnkBtn="secondary"
                          size="sm"
                          (click)="openPlanModal(tenant)"
                        >
                          Ubah Kuota
                        </button>
                        @if (tenant.status === 'active') {
                          <button
                            type="button"
                            mnkBtn="destructiveSoft"
                            size="sm"
                            (click)="promptStatusChange(tenant)"
                          >
                            Suspend
                          </button>
                        } @else {
                          <button
                            type="button"
                            mnkBtn="secondary"
                            size="sm"
                            (click)="promptStatusChange(tenant)"
                            class="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          >
                            Aktifkan
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="px-6 py-10 text-center text-sm text-zinc-600">
                      Tidak ada tenant yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <mnk-pagination
            [totalItems]="filteredTenants().length"
            [pageSize]="pageSize"
            [currentPage]="currentPage()"
            itemLabel="perusahaan terdaftar"
            (pageChange)="currentPage.set($event)"
          />
        </div>
      </mnk-state-container>
    </div>

    <!-- Confirm Suspend / Activate Modal (FigCraft 2898) -->
    @if (statusTarget(); as target) {
      <mnk-confirm-dialog
        [open]="true"
        [title]="
          target.status === 'active'
            ? 'Suspend Tenant ' + target.name + '?'
            : 'Aktifkan Kembali Tenant ' + target.name + '?'
        "
        [description]="
          target.status === 'active'
            ? 'Seluruh Admin HR dan ' + target.employee_count + ' karyawan tenant ini tidak akan bisa mengakses workspace hingga status diaktifkan kembali. Data payroll tetap tersimpan aman.'
            : 'Seluruh akun di perusahaan ini akan dapat mengakses kembali workspace payroll dan portal karyawan.'
        "
        [confirmLabel]="target.status === 'active' ? 'Ya, Suspend Tenant' : 'Ya, Aktifkan Tenant'"
        [tone]="target.status === 'active' ? 'destructive' : 'brandApprove'"
        [busy]="mutating()"
        (cancelled)="statusTarget.set(null)"
        (confirmed)="confirmStatusChange()"
      />
    }

    <!-- Upgrade / Downgrade Plan Modal (FigCraft 2898) -->
    @if (planTarget(); as target) {
      <mnk-modal
        [open]="true"
        [title]="'Ubah Paket — ' + target.name"
        (closed)="planTarget.set(null)"
      >
        <div class="space-y-3">
          @for (opt of planOptions; track opt.plan) {
            <button
              type="button"
              (click)="selectedPlanChoice.set(opt.plan)"
              [class]="
                selectedPlanChoice() === opt.plan
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
              "
              class="flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors"
            >
              <span>{{ opt.label }}</span>
              <span class="font-mono text-xs uppercase">{{ opt.plan }}</span>
            </button>
          }
        </div>

        <div class="mt-6 flex justify-end gap-2">
          <button
            type="button"
            (click)="planTarget.set(null)"
            class="inline-flex min-h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-100"
          >
            Batal
          </button>
          <button
            type="button"
            [disabled]="mutating()"
            (click)="savePlanChange()"
            class="inline-flex min-h-10 items-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {{ mutating() ? 'Menyimpan...' : 'Simpan Paket' }}
          </button>
        </div>
      </mnk-modal>
    }
  `,
})
export class SuperadminTenantsPageComponent implements OnInit {
  private readonly authService = inject(AuthService, { optional: true });
  private readonly layoutContext = inject(LayoutContextService);
  private readonly superadminData = inject(SuperadminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly Math = Math;
  protected readonly pageSize = 10;
  protected readonly planOptions: readonly { plan: PlanTier; label: string; maxEmployees: number }[] = [
    { plan: 'starter', label: 'Starter Plan — Maks. 15 Karyawan (Rp 0/bln)', maxEmployees: 15 },
    { plan: 'pro', label: 'Pro / Business Plan — Tanpa Batas Karyawan', maxEmployees: 2147483647 },
    { plan: 'enterprise', label: 'Enterprise Plan — Multi-Entitas Khusus', maxEmployees: 2147483647 },
  ];

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly mutating = signal(false);
  protected readonly errorMessage = signal('Gagal memuat daftar tenant perusahaan.');

  protected readonly tenants = signal<TenantOverviewRow[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<'all' | 'active' | 'suspended'>('all');
  protected readonly planFilter = signal<'all' | PlanTier>('all');
  protected readonly currentPage = signal(1);

  protected readonly statusTarget = signal<TenantOverviewRow | null>(null);
  protected readonly planTarget = signal<TenantOverviewRow | null>(null);
  protected readonly selectedPlanChoice = signal<PlanTier>('pro');

  protected readonly activeCount = computed(
    () => this.tenants().filter((t) => t.status === 'active').length,
  );
  protected readonly suspendedCount = computed(
    () => this.tenants().filter((t) => t.status === 'suspended').length,
  );
  protected readonly proCount = computed(
    () => this.tenants().filter((t) => t.plan !== 'starter').length,
  );
  protected readonly starterCount = computed(
    () => this.tenants().filter((t) => t.plan === 'starter').length,
  );

  protected readonly filteredTenants = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const s = this.statusFilter();
    const p = this.planFilter();

    return this.tenants().filter((t) => {
      if (s !== 'all' && t.status !== s) return false;
      if (p !== 'all' && t.plan !== p) return false;
      if (q) {
        const hay = `${t.name} ${t.id} ${t.industry ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly pagedTenants = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredTenants().slice(start, start + this.pageSize);
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadTenants();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Superadmin', route: '/superadmin/dashboard' }, { label: 'Manajemen Tenant' }],
      'Manajemen Tenant',
      null,
    );
    this.reloadTracker.markInit(this.authService?.profile()?.id ?? null);
    void this.loadTenants();
  }

  protected async loadTenants(isRetry = false): Promise<void> {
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

      const list = await this.superadminData.getTenantsOverview();
      this.tenants.set(list);
      this.viewState.set(list.length === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Daftar tenant berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal menjalankan RPC get_tenants_overview.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected quotaPct(tenant: TenantOverviewRow): number {
    if (tenant.max_employees <= 0) return 0;
    return Math.round((tenant.employee_count / tenant.max_employees) * 100);
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected onPlanFilter(event: Event): void {
    this.planFilter.set((event.target as HTMLSelectElement).value as 'all' | PlanTier);
    this.currentPage.set(1);
  }

  protected promptStatusChange(tenant: TenantOverviewRow): void {
    this.statusTarget.set(tenant);
  }

  protected async confirmStatusChange(): Promise<void> {
    const target = this.statusTarget();
    if (!target) return;

    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    this.mutating.set(true);
    try {
      await this.superadminData.updateCompanyStatus(target.id, nextStatus);
      this.tenants.update((list) =>
        list.map((t) => (t.id === target.id ? { ...t, status: nextStatus } : t)),
      );
      this.statusTarget.set(null);
      this.toastService.success(
        `Status ${target.name} diubah menjadi ${nextStatus.toUpperCase()}.`,
      );
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal mengubah status tenant.',
      );
    } finally {
      this.mutating.set(false);
    }
  }

  protected openPlanModal(tenant: TenantOverviewRow): void {
    this.planTarget.set(tenant);
    this.selectedPlanChoice.set(tenant.plan);
  }

  protected async savePlanChange(): Promise<void> {
    const target = this.planTarget();
    if (!target) return;

    const choice = this.selectedPlanChoice();
    const meta = this.planOptions.find((o) => o.plan === choice) ?? this.planOptions[0];

    this.mutating.set(true);
    try {
      await this.superadminData.updateCompanyPlan(target.id, choice);
      this.tenants.update((list) =>
        list.map((t) =>
          t.id === target.id ? { ...t, plan: choice, max_employees: meta.maxEmployees } : t,
        ),
      );
      this.planTarget.set(null);
      this.toastService.success(`Paket ${target.name} diperbarui ke ${choice.toUpperCase()}.`);
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal memperbarui paket langganan.',
      );
    } finally {
      this.mutating.set(false);
    }
  }

  protected exportTenantsCsv(): void {
    if (this.filteredTenants().length === 0) {
      this.toastService.warning('Belum ada data tenant untuk diekspor.');
      return;
    }

    const header = ['ID', 'Perusahaan', 'Bidang Usaha', 'Paket', 'Status', 'Karyawan Aktif', 'Kuota Maks'];
    const rows = this.filteredTenants().map((t) => [
      t.id,
      t.name,
      t.industry ?? '',
      t.plan,
      t.status,
      String(t.employee_count),
      String(t.max_employees),
    ]);

    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'monerik-tenants.csv';
      a.click();
      URL.revokeObjectURL(url);
    }
    this.toastService.success('Daftar tenant berhasil diekspor ke CSV.');
  }
}
