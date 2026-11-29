import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { AuditLog } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import { CompanyAdminDataService } from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { formatDateTimeWib, formatRupiah, getInitials } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { PaginationComponent } from '../../shared/ui/pagination/pagination';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * AdminAuditLogsPageComponent (/admin/audit-logs) — FigCraft `Admin/AuditLogs/ReadOnly` (9733)
 * + `Pattern/AuditLogDiffRow/ReadOnly` (1726).
 */
@Component({
  selector: 'mnk-admin-audit-logs-page',
  imports: [ButtonDirective, IconComponent, StateContainerComponent, PaginationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Audit Log Aktivitas
        </h1>

        <button type="button" mnkBtn="secondary" size="md" (click)="exportLogsCsv()">
          <mnk-icon name="file-export" size="sm" />
          <span>Ekspor Log CSV</span>
        </button>
      </div>

      <!-- Filter Toolbar (FigCraft 9733: clean standalone inputs) -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="relative flex-1 sm:max-w-md">
          <mnk-icon
            name="search"
            size="sm"
            class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="search"
            [value]="searchQuery()"
            (input)="onSearch($event)"
            placeholder="Cari pelaku, ID record, tabel, atau nilai perubahan..."
            aria-label="Cari audit log"
            class="h-10 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-950 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <select
          [value]="tableFilter()"
          (change)="onTableFilter($event)"
          aria-label="Filter kategori tabel"
          class="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
        >
          <option value="all">Kategori: Semua</option>
          <option value="employees">Karyawan (employees)</option>
          <option value="payroll_runs">Payroll (payroll_runs)</option>
          <option value="reimbursements">Reimbursement</option>
        </select>
      </div>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="table"
        [skeletonCount]="4"
        emptyTitle="Belum ada catatan aktivitas audit"
        emptyDescription="Aktivitas perubahan gaji, rekening bank, dan penguncian payroll akan terekam otomatis di sini."
        emptyCtaLabel="Segarkan Audit Log"
        emptyIllustration="assets/illustrations/illust-empty-audit-logs.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadAuditLogs(true)"
        (retry)="loadAuditLogs(true)"
      >
        <div class="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead class="bg-zinc-50 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                <tr>
                  <th scope="col" class="px-4 py-3 sm:px-6">Waktu &amp; Pelaku</th>
                  <th scope="col" class="px-4 py-3">Aktivitas &amp; Objek</th>
                  <th scope="col" class="px-4 py-3">Perubahan (Sebelum &rarr; Sesudah)</th>
                  <th scope="col" class="px-4 py-3 sm:px-6">Kategori</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-200 bg-white">
                @for (log of pagedLogs(); track log.id) {
                  <tr class="align-top">
                    <td class="px-4 py-4 sm:px-6">
                      <p class="text-xs text-zinc-500">{{ formatTime(log.created_at) }}</p>
                      <div class="mt-2 flex items-center gap-2">
                        <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-700">
                          {{ initials(actorLabel(log)) }}
                        </span>
                        <div class="min-w-0">
                          <p class="truncate text-xs font-medium text-zinc-950">{{ actorLabel(log) }}</p>
                          <p class="font-mono text-[11px] text-zinc-500">ID: {{ log.actor_id.slice(0, 8) }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-4">
                      <p class="font-medium text-zinc-950">{{ actionLabel(log) }}</p>
                      <p class="mt-1 font-mono text-xs text-zinc-500">
                        Ref: {{ log.record_id.slice(0, 8).toUpperCase() }}
                      </p>
                    </td>
                    <td class="px-4 py-4">
                      <div class="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
                        <div class="flex-1 rounded-lg border border-red-200 bg-red-50 p-3">
                          <p class="text-[10px] font-medium uppercase tracking-[0.06em] text-red-700">
                            Sebelum
                          </p>
                          <dl class="mt-1.5 space-y-1 text-xs text-red-700">
                            @for (entry of formatDiffEntries(log.old_data); track entry.label) {
                              <div class="flex items-baseline justify-between gap-2">
                                <dt class="opacity-80">{{ entry.label }}</dt>
                                <dd [class]="entry.mono ? 'font-mono' : 'fintech-number'" class="font-medium">
                                  {{ entry.value }}
                                </dd>
                              </div>
                            }
                          </dl>
                        </div>

                        <span class="hidden shrink-0 items-center justify-center text-zinc-400 md:inline-flex" aria-hidden="true">
                          <mnk-icon name="arrow-right" size="xs" />
                        </span>

                        <div class="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                          <p class="text-[10px] font-medium uppercase tracking-[0.06em] text-emerald-700">
                            Sesudah
                          </p>
                          <dl class="mt-1.5 space-y-1 text-xs text-emerald-700">
                            @for (entry of formatDiffEntries(log.new_data); track entry.label) {
                              <div class="flex items-baseline justify-between gap-2">
                                <dt class="opacity-80">{{ entry.label }}</dt>
                                <dd [class]="entry.mono ? 'font-mono' : 'fintech-number'" class="font-medium">
                                  {{ entry.value }}
                                </dd>
                              </div>
                            }
                          </dl>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-4 text-xs font-medium text-emerald-700 sm:px-6">
                      {{ categoryLabel(log.table_name) }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="px-6 py-10 text-center text-sm text-zinc-600">
                      Tidak ada catatan audit yang cocok dengan filter pencarian.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <mnk-pagination
            [totalItems]="filteredLogs().length"
            [pageSize]="pageSize"
            [currentPage]="currentPage()"
            itemLabel="aktivitas"
            (pageChange)="currentPage.set($event)"
          />
        </div>
      </mnk-state-container>
    </div>
  `,
})
export class AdminAuditLogsPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly pageSize = 10;
  protected readonly formatTime = formatDateTimeWib;
  protected readonly initials = getInitials;

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat catatan audit_logs.');

  protected readonly logs = signal<AuditLog[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly tableFilter = signal('all');
  protected readonly currentPage = signal(1);

  protected readonly filteredLogs = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const tbl = this.tableFilter();
    return this.logs().filter((log) => {
      if (tbl !== 'all' && log.table_name !== tbl) return false;
      if (q) {
        const hay = `${log.table_name} ${log.action} ${log.record_id} ${JSON.stringify(log.old_data ?? {})} ${JSON.stringify(log.new_data ?? {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly pagedLogs = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredLogs().slice(start, start + this.pageSize);
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadAuditLogs();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Admin', route: '/admin/dashboard' }, { label: 'Audit Log' }],
      'Audit Log',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadAuditLogs();
  }

  protected async loadAuditLogs(isRetry = false): Promise<void> {
    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const profile =
        getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
      this.reloadTracker.markLoaded(profile?.id ?? null);
      const companyId = profile?.company_id;
      if (!companyId) {
        this.viewState.set('error');
        return;
      }

      const logs = await this.adminData.getAuditLogs(companyId);
      this.logs.set(logs);
      this.viewState.set(logs.length === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Audit log berhasil disegarkan.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca tabel audit_logs.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected actionLabel(log: AuditLog): string {
    if (log.action === 'PAYROLL_PAID') return 'Mengunci siklus payroll menjadi Paid';
    if (log.action === 'INSERT') return `Menambahkan baris baru pada ${log.table_name}`;
    return `Memperbarui data sensitif pada ${log.table_name}`;
  }

  protected actorLabel(log: AuditLog): string {
    const profile = this.authService.profile();
    if (profile && log.actor_id === profile.id) {
      return profile.full_name || 'Company Admin';
    }
    return `Admin ${log.actor_id.slice(0, 6).toUpperCase()}`;
  }

  protected categoryLabel(tableName: string): string {
    if (tableName === 'employees') return 'Karyawan';
    if (tableName === 'payroll_runs') return 'Payroll';
    if (tableName === 'reimbursements') return 'Reimbursement';
    return tableName;
  }

  protected formatDiffEntries(
    data: Record<string, unknown> | null,
  ): { label: string; value: string; mono: boolean }[] {
    if (!data || Object.keys(data).length === 0) {
      return [{ label: 'Status', value: 'Belum tercatat / Kosong', mono: false }];
    }

    const labelMap: Record<string, string> = {
      base_salary: 'Gaji Pokok',
      fixed_allowance: 'Tunjangan Tetap',
      fixed_deduction: 'Potongan Tetap',
      bank_name: 'Bank',
      bank_account_number: 'Rekening Bank',
      status: 'Status',
      total_disbursed: 'Total Dibayarkan',
      overtime_bonus: 'Lembur & Bonus',
      other_deductions: 'Potongan Lain',
      net_salary: 'Take Home Pay',
      amount: 'Nominal',
    };

    const moneyKeys = new Set([
      'base_salary',
      'fixed_allowance',
      'fixed_deduction',
      'total_disbursed',
      'overtime_bonus',
      'other_deductions',
      'net_salary',
      'amount',
    ]);

    return Object.entries(data).map(([key, raw]) => {
      const label = labelMap[key] ?? key;
      if (moneyKeys.has(key) && typeof raw === 'number') {
        return { label, value: formatRupiah(raw), mono: false };
      }
      if (key.includes('account') || key === 'ref_number') {
        return { label, value: String(raw ?? '—'), mono: true };
      }
      return {
        label,
        value: raw === null || raw === undefined ? '—' : String(raw),
        mono: false,
      };
    });
  }

  protected formatPayload(data: Record<string, unknown> | null): string {
    if (!data || Object.keys(data).length === 0) return '—';
    return JSON.stringify(data, null, 2);
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected onTableFilter(event: Event): void {
    this.tableFilter.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(1);
  }

  protected exportLogsCsv(): void {
    if (this.filteredLogs().length === 0) {
      this.toastService.warning('Belum ada catatan audit untuk diekspor.');
      return;
    }

    const header = ['Waktu', 'Pelaku', 'Tabel', 'Aksi', 'Record ID', 'Sebelum', 'Sesudah'];
    const rows = this.filteredLogs().map((log) => [
      log.created_at,
      log.actor_id,
      log.table_name,
      log.action,
      log.record_id,
      JSON.stringify(log.old_data ?? {}),
      JSON.stringify(log.new_data ?? {}),
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'monerik-audit-logs.csv';
      a.click();
      URL.revokeObjectURL(url);
    }
    this.toastService.success('Audit log berhasil diekspor ke CSV.');
  }
}
