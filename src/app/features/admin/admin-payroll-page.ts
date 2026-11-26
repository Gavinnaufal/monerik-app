import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PayrollRun } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  PayrollItemWithEmployee,
} from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import {
  formatPeriodId,
  formatRupiah,
  maskBankAccount,
} from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ConfirmDialogComponent } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { IconComponent } from '../../shared/ui/icon/icon';
import { PaginationComponent } from '../../shared/ui/pagination/pagination';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

const MONTH_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
] as const;

/**
 * AdminPayrollPageComponent (/admin/payroll) — FigCraft `Admin/Payroll/RunStepperAndTable` (2363)
 * + `Admin/Payroll/ConfirmMarkPaid` (3479).
 * All calculations (`net_salary`, `total_disbursed`, `ref_number`) are read directly from PostgreSQL;
 * adjustments use RPC `update_payroll_item_adjustment`.
 */
@Component({
  selector: 'mnk-admin-payroll-page',
  imports: [
    FormsModule,
    ButtonDirective,
    IconComponent,
    StateContainerComponent,
    StatusChipComponent,
    ConfirmDialogComponent,
    PaginationComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Top Controls: Period Selector + Generate Payroll Run (RPC) -->
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 class="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
            Siklus Penggajian &mdash; {{ activeRunLabel() }}
          </h1>
          <p class="mt-1 text-sm text-zinc-600">
            Generate draf via RPC server, ekspor CSV transfer bank, lalu kunci status menjadi Paid.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            [(ngModel)]="selectedMonth"
            aria-label="Pilih bulan payroll"
            class="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            @for (m of monthOptions; track m.value) {
              <option [ngValue]="m.value">{{ m.label }}</option>
            }
          </select>

          <select
            [(ngModel)]="selectedYear"
            aria-label="Pilih tahun payroll"
            class="h-10 rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            @for (y of yearOptions; track y) {
              <option [ngValue]="y">{{ y }}</option>
            }
          </select>

          <button
            type="button"
            mnkBtn="primary"
            size="md"
            [disabled]="generating()"
            (click)="onGeneratePayrollRun()"
          >
            @if (generating()) {
              <mnk-icon name="spinner" size="sm" [spin]="true" />
              <span>Membuat Siklus...</span>
            } @else {
              <mnk-icon name="plus" size="sm" />
              <span>Buat Siklus Gaji</span>
            }
          </button>
        </div>
      </div>

      <!-- Run Selector Pills if multiple runs exist -->
      @if (runs().length > 0) {
        <div class="flex flex-wrap items-center gap-2">
          @for (run of runs(); track run.id) {
            <button
              type="button"
              (click)="selectRun(run)"
              [class]="
                selectedRun()?.id === run.id
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
              "
              class="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors"
            >
              <span>{{ formatPeriod(run.period_month, run.period_year) }}</span>
              <span class="uppercase opacity-80">({{ run.status }})</span>
            </button>
          }
        </div>
      }

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="table"
        [skeletonCount]="5"
        emptyTitle="Belum ada siklus gaji untuk perusahaan ini"
        emptyDescription="Pilih bulan dan tahun lalu klik Buat Siklus Gaji untuk menarik gaji pokok dan reimbursement approved."
        emptyCtaLabel="Buat Siklus Gaji Pertama"
        emptyIllustration="assets/illustrations/illust-empty-payslips.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="onGeneratePayrollRun()"
        (retry)="loadPayroll(true)"
      >
        @if (selectedRun(); as run) {
          <div class="space-y-6">
            <!-- 5-Step Payroll Run Stepper (FigCraft Pattern/PayrollRunStepper/Default) -->
            <section class="rounded-xl border border-zinc-200 bg-white p-5">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div class="flex flex-wrap items-center gap-3">
                  <h2 class="text-sm font-semibold text-zinc-950">
                    Alur Siklus Gaji &mdash; {{ formatPeriod(run.period_month, run.period_year) }}
                  </h2>
                  <mnk-status-chip [status]="run.status" />
                  <span class="font-mono tabular-nums text-xs font-medium text-zinc-600">
                    Total Disbursed: {{ formatRupiah(run.total_disbursed) }}
                  </span>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <button type="button" mnkBtn="secondary" size="sm" (click)="exportBankCsv()">
                    <mnk-icon name="file-export" size="xs" />
                    <span>Ekspor CSV Bank</span>
                  </button>

                  @if (run.status !== 'paid') {
                    <button
                      type="button"
                      mnkBtn="brandApprove"
                      size="sm"
                      (click)="confirmMarkPaidOpen.set(true)"
                    >
                      <mnk-icon name="check-circle" size="xs" />
                      <span>Tandai Dibayar</span>
                    </button>
                  }
                </div>
              </div>

              <!-- Horizontal Stepper matching FigCraft Pattern/PayrollRunStepper/Default (1594) -->
              <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
                @for (step of stepperLabels; track step.num) {
                  <div
                    [class]="stepClass(step.num, run.status)"
                    class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] transition-colors"
                  >
                    @if (run.status === 'paid' || step.num <= 3) {
                      <mnk-icon name="check-circle" size="sm" class="text-emerald-600" />
                    } @else if (step.num === 4) {
                      <mnk-icon name="file-export" size="sm" class="text-white" />
                    } @else {
                      <mnk-icon name="lock" size="sm" class="text-zinc-400" />
                    }
                    <span>{{ step.num }}. {{ step.label }}</span>
                  </div>
                }
              </div>
            </section>

            <!-- Formula & Adjustment Card for Selected Employee Row (FigCraft 6928) -->
            @if (focusedItem(); as item) {
              <section class="rounded-xl border border-zinc-200 bg-white p-5">
                <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h2 class="text-sm font-semibold text-zinc-950">
                      Rincian &amp; Penyesuaian Slip &mdash; {{ item.employees?.full_name ?? 'Karyawan' }}
                      <span class="text-zinc-500">({{ item.employees?.departments?.name ?? 'Umum' }})</span>
                    </h2>
                    <p class="mt-0.5 text-xs text-zinc-500">
                      Rumus Server: THP = (Gaji Pokok + Tunjangan Tetap + Lembur &amp; Bonus + Reimbursement) &minus; (Potongan Tetap + Potongan Lain)
                    </p>
                  </div>
                  <p class="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                    Take Home Pay (net_salary): {{ formatRupiah(item.net_salary) }}
                  </p>
                </div>

                <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div class="rounded-lg border border-zinc-200 bg-zinc-100/70 p-3">
                    <p class="text-[11px] font-medium text-zinc-600">Gaji Pokok</p>
                    <p class="mt-1 font-mono tabular-nums text-sm font-semibold text-zinc-950">
                      {{ formatRupiah(item.base_salary) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-zinc-100/70 p-3">
                    <p class="text-[11px] font-medium text-zinc-600">Tunjangan Tetap</p>
                    <p class="mt-1 font-mono tabular-nums text-sm font-semibold text-zinc-950">
                      {{ formatRupiah(item.allowances) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-white p-3">
                    <label for="adj-overtime" class="block text-[11px] font-medium text-zinc-600">
                      Lembur &amp; Bonus (overtime_bonus)
                    </label>
                    <input
                      id="adj-overtime"
                      type="number"
                      min="0"
                      [disabled]="run.status === 'paid' || savingItem()"
                      [(ngModel)]="editOvertimeBonus"
                      class="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-right font-mono tabular-nums text-xs font-semibold text-zinc-950 focus:border-emerald-600 focus:outline-none disabled:bg-zinc-50"
                    />
                  </div>

                  <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                    <p class="text-[11px] font-medium text-emerald-700">Reimbursement</p>
                    <p class="mt-1 font-mono tabular-nums text-sm font-semibold text-emerald-700">
                      {{ formatRupiah(item.reimbursement_total, true) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-zinc-100/70 p-3">
                    <p class="text-[11px] font-medium text-zinc-600">Potongan Tetap</p>
                    <p class="mt-1 font-mono tabular-nums text-sm font-semibold text-red-700">
                      {{ formatRupiah(-item.deductions) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-white p-3">
                    <label for="adj-other-deductions" class="block text-[11px] font-medium text-zinc-600">
                      Potongan Lain (other_deductions)
                    </label>
                    <input
                      id="adj-other-deductions"
                      type="number"
                      min="0"
                      [disabled]="run.status === 'paid' || savingItem()"
                      [(ngModel)]="editOtherDeductions"
                      class="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-right font-mono tabular-nums text-xs font-semibold text-zinc-950 focus:border-emerald-600 focus:outline-none disabled:bg-zinc-50"
                    />
                  </div>
                </div>

                @if (run.status !== 'paid') {
                  <div class="mt-3 flex justify-end">
                    <button
                      type="button"
                      mnkBtn="primary"
                      size="sm"
                      [disabled]="savingItem()"
                      (click)="saveItemAdjustment(item)"
                    >
                      {{ savingItem() ? 'Menyimpan...' : 'Simpan Penyesuaian Baris' }}
                    </button>
                  </div>
                }
              </section>
            }

            <!-- Payroll Data Table (FigCraft Pattern/PayrollDataTable/FullStates 1603) -->
            <section class="overflow-hidden rounded-xl border border-zinc-200 bg-white">
              <div class="flex flex-col justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
                <div class="relative w-full max-w-xs">
                  <mnk-icon
                    name="search"
                    size="sm"
                    class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    type="search"
                    [value]="searchQuery()"
                    (input)="onSearch($event)"
                    placeholder="Cari nama karyawan atau bank..."
                    aria-label="Cari baris payroll"
                    class="h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 pr-3 pl-9 text-xs text-zinc-950 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    mnkBtn="secondary"
                    size="sm"
                    (click)="compactMode.set(!compactMode())"
                  >
                    Density: {{ compactMode() ? 'Compact' : 'Comfortable' }}
                  </button>
                </div>
              </div>

              <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
                  <thead class="bg-zinc-50 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                    <tr>
                      <th scope="col" class="px-4 py-3 sm:px-6">Karyawan &amp; Ref</th>
                      <th scope="col" class="px-4 py-3">Rekening Snapshot (Masked)</th>
                      <th scope="col" class="px-4 py-3 text-right">Gaji Pokok</th>
                      <th scope="col" class="px-4 py-3 text-right">Take Home Pay</th>
                      <th scope="col" class="px-4 py-3">Status</th>
                      <th scope="col" class="px-4 py-3 text-right sm:px-6">Aksi</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-zinc-200 bg-white">
                    @for (item of pagedItems(); track item.id) {
                      <tr
                        (click)="focusItem(item)"
                        [class]="focusedItem()?.id === item.id ? 'bg-zinc-100/80' : 'hover:bg-zinc-50'"
                        class="cursor-pointer transition-colors"
                      >
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 sm:px-6">
                          <p class="font-medium text-zinc-950">
                            {{ item.employees?.full_name ?? 'Karyawan' }}
                          </p>
                          <p class="font-mono text-xs text-zinc-500">
                            {{ item.ref_number ?? '—' }}
                          </p>
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-zinc-600">
                          {{ item.snapshot_bank_name }}
                          <span class="font-mono tabular-nums">{{ maskBank(item.snapshot_bank_account) }}</span>
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-right font-mono tabular-nums text-zinc-600">
                          {{ formatRupiah(item.base_salary) }}
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-right font-mono tabular-nums font-semibold text-zinc-950">
                          {{ formatRupiah(item.net_salary) }}
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4">
                          <mnk-status-chip [status]="run.status" />
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-right sm:px-6">
                          <button
                            type="button"
                            (click)="focusItem(item); $event.stopPropagation()"
                            class="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Rincian
                          </button>
                        </td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="6" class="px-6 py-10 text-center text-sm text-zinc-600">
                          Tidak ada data karyawan yang cocok dengan filter pencarian Anda.
                        </td>
                      </tr>
                    }
                  </tbody>
                  @if (filteredItems().length > 0) {
                    <tfoot class="border-t border-zinc-200 bg-zinc-50">
                      <tr>
                        <td colspan="3" class="px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-zinc-950 sm:px-6">
                          TOTAL SIKLUS {{ formatPeriod(run.period_month, run.period_year).toUpperCase() }} ({{ items().length }} KARYAWAN)
                        </td>
                        <td class="px-4 py-3 text-right font-mono tabular-nums text-sm font-semibold text-emerald-700">
                          {{ formatRupiah(run.total_disbursed) }}
                        </td>
                        <td colspan="2"></td>
                      </tr>
                    </tfoot>
                  }
                </table>
              </div>

              <mnk-pagination
                [totalItems]="filteredItems().length"
                [pageSize]="pageSize"
                [currentPage]="currentPage()"
                itemLabel="baris slip"
                (pageChange)="currentPage.set($event)"
              />
            </section>
          </div>
        }
      </mnk-state-container>
    </div>

    <!-- Confirm Mark Paid Modal (FigCraft 3479) -->
    @if (selectedRun(); as run) {
      <mnk-confirm-dialog
        [open]="confirmMarkPaidOpen()"
        badgeText="Aksi Tidak Dapat Dibatalkan"
        [title]="'Tandai Siklus ' + formatPeriod(run.period_month, run.period_year) + ' Dibayar?'"
        [description]="
          items().length +
          ' slip gaji (total ' +
          formatRupiah(run.total_disbursed) +
          ') akan dikunci permanen, reimbursement terkait dikunci menjadi Paid, dan slip gaji terbit ke Portal Karyawan.'
        "
        cancelLabel="Batal"
        secondaryLabel="Ekspor CSV Bank"
        confirmLabel="Ya, Tandai Dibayar"
        tone="brandApprove"
        [busy]="markingPaid()"
        (cancelled)="confirmMarkPaidOpen.set(false)"
        (secondaryAction)="exportBankCsv()"
        (confirmed)="confirmMarkPaid()"
      />
    }
  `,
})
export class AdminPayrollPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly pageSize = 10;
  protected readonly monthOptions = MONTH_OPTIONS;
  protected readonly yearOptions = [2025, 2026, 2027];
  protected readonly stepperLabels = [
    { num: 1, label: 'Pilih Periode' },
    { num: 2, label: 'Buat Siklus' },
    { num: 3, label: 'Tinjau & Sesuaikan' },
    { num: 4, label: 'Ekspor CSV Bank' },
    { num: 5, label: 'Tandai Dibayar' },
  ];

  protected selectedMonth = 11;
  protected selectedYear = 2026;

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly generating = signal(false);
  protected readonly savingItem = signal(false);
  protected readonly markingPaid = signal(false);
  protected readonly confirmMarkPaidOpen = signal(false);
  protected readonly errorMessage = signal('Gagal memuat siklus penggajian.');

  protected readonly runs = signal<PayrollRun[]>([]);
  protected readonly selectedRun = signal<PayrollRun | null>(null);
  protected readonly items = signal<PayrollItemWithEmployee[]>([]);
  protected readonly focusedItem = signal<PayrollItemWithEmployee | null>(null);

  protected editOvertimeBonus = 0;
  protected editOtherDeductions = 0;

  protected readonly searchQuery = signal('');
  protected readonly compactMode = signal(false);
  protected readonly currentPage = signal(1);

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatPeriod = formatPeriodId;
  protected readonly maskBank = maskBankAccount;

  protected readonly activeRunLabel = computed(() => {
    const run = this.selectedRun();
    return run
      ? formatPeriodId(run.period_month, run.period_year)
      : formatPeriodId(this.selectedMonth, this.selectedYear);
  });

  protected readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.items();
    return this.items().filter((item) => {
      const ref = item.ref_number ?? '';
      const hay = `${item.employees?.full_name ?? ''} ${ref} ${item.snapshot_bank_name}`.toLowerCase();
      return hay.includes(q);
    });
  });

  protected readonly pagedItems = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredItems().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [
        { label: 'Admin', route: '/admin/dashboard' },
        { label: 'Siklus Gaji', route: '/admin/payroll' },
        { label: this.activeRunLabel() },
      ],
      'Siklus Gaji',
      null,
    );
    void this.loadPayroll();
  }

  protected async loadPayroll(isRetry = false): Promise<void> {
    const companyId = this.authService.profile()?.company_id;
    if (!companyId) {
      this.viewState.set('error');
      this.errorMessage.set('Profil tidak terhubung dengan perusahaan.');
      return;
    }

    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const runs = await this.adminData.getPayrollRuns(companyId);
      this.runs.set(runs);

      if (runs.length === 0) {
        this.selectedRun.set(null);
        this.items.set([]);
        this.focusedItem.set(null);
        this.viewState.set('empty');
        return;
      }

      const targetRun =
        (this.selectedRun() && runs.find((r) => r.id === this.selectedRun()!.id)) ?? runs[0];
      await this.selectRun(targetRun);
      this.viewState.set('ready');

      if (isRetry) {
        this.toastService.success('Data siklus gaji berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca tabel payroll_runs.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected async selectRun(run: PayrollRun): Promise<void> {
    this.selectedRun.set(run);
    this.currentPage.set(1);
    const items = await this.adminData.getPayrollItems(run.id);
    this.items.set(items);
    if (items.length > 0) {
      this.focusItem(items[0]);
    } else {
      this.focusedItem.set(null);
    }
  }

  protected focusItem(item: PayrollItemWithEmployee): void {
    this.focusedItem.set(item);
    this.editOvertimeBonus = item.overtime_bonus ?? 0;
    this.editOtherDeductions = item.other_deductions ?? 0;
  }

  protected stepClass(stepNum: number, status: PayrollRun['status']): string {
    if (status === 'paid' || stepNum <= 3) {
      return 'text-emerald-700 font-medium';
    }
    if (stepNum === 4) {
      return 'bg-zinc-950 text-white font-medium';
    }
    return 'text-zinc-500';
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected async onGeneratePayrollRun(): Promise<void> {
    this.generating.set(true);
    try {
      await this.adminData.generatePayrollRun(this.selectedMonth, this.selectedYear);
      await this.loadPayroll();
      this.toastService.success(
        `Siklus gaji ${formatPeriodId(this.selectedMonth, this.selectedYear)} berhasil dibuat via RPC.`,
      );
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal menjalankan RPC generate_payroll_run.',
      );
    } finally {
      this.generating.set(false);
    }
  }

  protected async saveItemAdjustment(item: PayrollItemWithEmployee): Promise<void> {
    this.savingItem.set(true);
    try {
      await this.adminData.updatePayrollItemAdjustment(
        item.id,
        Number(this.editOvertimeBonus) || 0,
        Number(this.editOtherDeductions) || 0,
      );

      const companyId = this.authService.profile()?.company_id;
      if (companyId) {
        const [runs, items] = await Promise.all([
          this.adminData.getPayrollRuns(companyId),
          this.adminData.getPayrollItems(item.payroll_run_id),
        ]);
        this.runs.set(runs);
        const refreshedRun = runs.find((r) => r.id === item.payroll_run_id) ?? this.selectedRun();
        this.selectedRun.set(refreshedRun);
        this.items.set(items);
        const nextFocus = items.find((r) => r.id === item.id);
        if (nextFocus) {
          this.focusItem(nextFocus);
        }
      }

      this.toastService.success('Penyesuaian nominal gaji berhasil dihitung ulang dan disimpan via RPC.');
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal menyimpan penyesuaian nominal.',
      );
    } finally {
      this.savingItem.set(false);
    }
  }

  protected exportBankCsv(): void {
    const run = this.selectedRun();
    if (!run || this.items().length === 0) {
      this.toastService.warning('Belum ada baris gaji untuk diekspor.');
      return;
    }

    const header = ['Referensi', 'Nama Karyawan', 'Bank', 'Nomor Rekening', 'Take Home Pay'];
    const rows = this.items().map((item) => [
      item.ref_number ?? '',
      item.employees?.full_name ?? '',
      item.snapshot_bank_name,
      item.snapshot_bank_account,
      String(item.net_salary),
    ]);

    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');

    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `monerik-transfer-${run.period_year}-${String(run.period_month).padStart(2, '0')}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    }

    this.toastService.success(
      `Rekap CSV Bank periode ${formatPeriodId(run.period_month, run.period_year)} berhasil diekspor.`,
    );
  }

  protected async confirmMarkPaid(): Promise<void> {
    const run = this.selectedRun();
    if (!run) return;

    this.markingPaid.set(true);
    try {
      await this.adminData.markPayrollPaid(run.id);
      this.confirmMarkPaidOpen.set(false);
      await this.loadPayroll();
      this.toastService.success(
        `Siklus gaji ${formatPeriodId(run.period_month, run.period_year)} berhasil ditandai dibayar.`,
      );
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal menjalankan RPC mark_payroll_paid.',
      );
    } finally {
      this.markingPaid.set(false);
    }
  }
}
