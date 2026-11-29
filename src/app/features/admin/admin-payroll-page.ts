import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { PayrollRun } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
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
import { RupiahInputDirective } from '../../shared/ui/rupiah-input/rupiah-input.directive';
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
    ButtonDirective,
    IconComponent,
    StateContainerComponent,
    StatusChipComponent,
    ConfirmDialogComponent,
    PaginationComponent,
    RupiahInputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Top Controls: Period Selector + Generate Payroll Run (RPC) -->
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Siklus Penggajian &mdash; {{ activeRunLabel() }}
        </h1>

        <div class="flex flex-wrap items-center gap-2">
          <select
            [value]="selectedMonth()"
            (change)="onMonthChange($event)"
            aria-label="Pilih bulan payroll"
            class="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            @for (m of monthOptions; track m.value) {
              <option [value]="m.value" [selected]="m.value === selectedMonth()">{{ m.label }}</option>
            }
          </select>

          <select
            [value]="selectedYear()"
            (change)="onYearChange($event)"
            aria-label="Pilih tahun payroll"
            class="fintech-number h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            @for (y of yearOptions; track y) {
              <option [value]="y" [selected]="y === selectedYear()">{{ y }}</option>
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
            <!-- 5-Step Payroll Run Stepper (FigCraft 2363 Pattern/PayrollRunStepper/Default) -->
            <section class="rounded-xl border border-zinc-200 bg-white p-5">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div class="flex flex-wrap items-center gap-3">
                  <h2 class="text-base font-medium text-zinc-950">
                    Alur Siklus Gaji &mdash; {{ formatPeriod(run.period_month, run.period_year) }}
                  </h2>
                  <mnk-status-chip [status]="run.status" />
                  <span class="fintech-number text-xs font-medium text-zinc-600">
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
              <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
                @for (step of stepperLabels; track step.num) {
                  <div
                    [class]="stepClass(step.num, run.status)"
                    class="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] transition-colors"
                  >
                    @if (run.status === 'paid' || step.num <= 3) {
                      <mnk-icon name="check-circle" size="sm" class="text-emerald-600" />
                    } @else if (step.num === 4) {
                      <mnk-icon name="file-export" size="sm" class="text-white" />
                    } @else {
                      <mnk-icon name="clock" size="sm" class="text-zinc-400" />
                    }
                    <span>{{ step.num }}. {{ step.label }}</span>
                  </div>
                }
              </div>
            </section>

            <!-- Formula & Adjustment Card for Selected Employee Row (FigCraft 2363 & 6928) -->
            @if (loadingItems()) {
              <div class="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
                Memuat rincian slip gaji untuk periode {{ formatPeriod(run.period_month, run.period_year) }}...
              </div>
            } @else if (itemsError(); as itemErr) {
              <div class="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center">
                <div>
                  <p class="text-sm font-medium text-red-700">Gagal memuat daftar slip gaji</p>
                  <p class="mt-0.5 text-xs text-red-700">{{ itemErr }}</p>
                </div>
                <button type="button" mnkBtn="secondary" size="sm" (click)="selectRun(run)">
                  Coba Lagi
                </button>
              </div>
            } @else {
            @if (focusedItem(); as item) {
              <section class="rounded-xl border border-zinc-200 bg-white p-5">
                <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h2 class="text-sm font-medium text-zinc-950">
                      Penyesuaian Gaji &amp; Rumus Take Home Pay &mdash; {{ item.employees?.full_name ?? 'Karyawan' }}
                      <span class="text-zinc-500">({{ item.employees?.departments?.name ?? 'Umum' }})</span>
                    </h2>
                  </div>
                  <p class="fintech-number text-sm font-semibold text-emerald-700">
                    Take Home Pay: {{ formatRupiah(item.net_salary) }}
                  </p>
                </div>

                <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <p class="text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-500">Gaji Pokok</p>
                    <p class="fintech-number mt-1 text-sm font-medium text-zinc-950">
                      {{ formatRupiah(item.base_salary) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <p class="text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-500">+ Tunjangan Tetap</p>
                    <p class="fintech-number mt-1 text-sm font-medium text-zinc-950">
                      {{ formatRupiah(item.allowances, true) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-emerald-600/70 bg-white p-3">
                    <label for="adj-overtime" class="block text-[11px] font-medium uppercase tracking-[0.04em] text-emerald-700">
                      + Lembur / Bonus (Input)
                    </label>
                    <input
                      id="adj-overtime"
                      type="text"
                      inputmode="numeric"
                      mnkRupiahInput
                      placeholder="Rp 0"
                      [disabled]="run.status === 'paid' || savingItem()"
                      [rupiahValue]="editOvertimeBonus()"
                      (rupiahChange)="editOvertimeBonus.set($event)"
                      class="fintech-number mt-1 w-full rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-right text-sm font-medium text-zinc-950 focus:border-emerald-600 focus:bg-white focus:outline-none disabled:bg-zinc-50"
                    />
                  </div>

                  <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                    <p class="text-[11px] font-medium uppercase tracking-[0.04em] text-emerald-700">+ Reimbursement (Auto)</p>
                    <p class="fintech-number mt-1 text-sm font-medium text-emerald-700">
                      {{ formatRupiah(item.reimbursement_total, true) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <p class="text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-500">&minus; Potongan Tetap</p>
                    <p class="fintech-number mt-1 text-sm font-medium text-red-700">
                      {{ formatRupiah(-item.deductions) }}
                    </p>
                  </div>

                  <div class="rounded-lg border border-zinc-200 bg-white p-3">
                    <label for="adj-other-deductions" class="block text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-500">
                      &minus; Potongan Lain (Input)
                    </label>
                    <input
                      id="adj-other-deductions"
                      type="text"
                      inputmode="numeric"
                      mnkRupiahInput
                      placeholder="Rp 0"
                      [disabled]="run.status === 'paid' || savingItem()"
                      [rupiahValue]="editOtherDeductions()"
                      (rupiahChange)="editOtherDeductions.set($event)"
                      class="fintech-number mt-1 w-full rounded border border-zinc-200 bg-zinc-50 px-2 py-1 text-right text-sm font-medium text-zinc-950 focus:border-emerald-600 focus:bg-white focus:outline-none disabled:bg-zinc-50"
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
                <div class="flex flex-wrap items-center gap-3">
                  <div class="relative w-full sm:w-64">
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
                      class="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pr-3 pl-9 text-xs text-zinc-950 focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div class="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    mnkBtn="ghost"
                    size="sm"
                    (click)="toggleSortThp()"
                  >
                    <span>SORT: THP {{ sortAsc() ? '↑' : '↓' }}</span>
                  </button>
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
                  <thead class="bg-zinc-50 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    <tr>
                      <th scope="col" class="px-4 py-3 sm:pl-6">Karyawan &amp; Ref</th>
                      <th scope="col" class="px-4 py-3">Rekening (Masked)</th>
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
                        [class]="focusedItem()?.id === item.id ? 'bg-zinc-50' : 'hover:bg-zinc-50/70'"
                        class="cursor-pointer transition-colors"
                      >
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 sm:pl-6">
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
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="fintech-number px-4 text-right text-zinc-600">
                          {{ formatRupiah(item.base_salary) }}
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="fintech-number px-4 text-right font-semibold text-zinc-950">
                          {{ formatRupiah(item.net_salary) }}
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-xs font-medium text-zinc-700">
                          {{ run.status === 'paid' ? 'Dibayar' : 'Draf' }}
                        </td>
                        <td [class]="compactMode() ? 'py-2.5' : 'py-4'" class="px-4 text-right sm:px-6">
                          <button
                            type="button"
                            (click)="focusItem(item); $event.stopPropagation()"
                            class="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Rincian &rarr;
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
                        <td colspan="3" class="px-4 py-3 text-xs font-medium uppercase tracking-[0.04em] text-zinc-950 sm:px-6">
                          SUBTOTAL SIKLUS {{ formatPeriod(run.period_month, run.period_year).toUpperCase() }} ({{ items().length }} KARYAWAN)
                        </td>
                        <td class="fintech-number px-4 py-3 text-right text-sm font-semibold text-emerald-700">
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
            }
          </div>
        }
      </mnk-state-container>
    </div>

    <!-- Confirm Mark Paid Modal (FigCraft 3479) -->
    @if (selectedRun(); as run) {
      <mnk-confirm-dialog
        [open]="confirmMarkPaidOpen()"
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

  protected readonly selectedMonth = signal(11);
  protected readonly selectedYear = signal(2026);

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly loadingItems = signal(false);
  protected readonly generating = signal(false);
  protected readonly savingItem = signal(false);
  protected readonly markingPaid = signal(false);
  protected readonly confirmMarkPaidOpen = signal(false);
  protected readonly errorMessage = signal('Gagal memuat siklus penggajian.');
  protected readonly itemsError = signal<string | null>(null);

  protected readonly runs = signal<PayrollRun[]>([]);
  protected readonly selectedRun = signal<PayrollRun | null>(null);
  protected readonly items = signal<PayrollItemWithEmployee[]>([]);
  protected readonly focusedItem = signal<PayrollItemWithEmployee | null>(null);

  protected readonly editOvertimeBonus = signal(0);
  protected readonly editOtherDeductions = signal(0);

  protected readonly searchQuery = signal('');
  protected readonly compactMode = signal(false);
  protected readonly sortAsc = signal(false);
  protected readonly currentPage = signal(1);

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatPeriod = formatPeriodId;
  protected readonly maskBank = maskBankAccount;

  protected readonly activeRunLabel = computed(() => {
    const run = this.selectedRun();
    return run
      ? formatPeriodId(run.period_month, run.period_year)
      : formatPeriodId(this.selectedMonth(), this.selectedYear());
  });

  protected readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = q
      ? this.items().filter((item) => {
          const ref = item.ref_number ?? '';
          const hay = `${item.employees?.full_name ?? ''} ${ref} ${item.snapshot_bank_name}`.toLowerCase();
          return hay.includes(q);
        })
      : this.items();
    const dir = this.sortAsc() ? 1 : -1;
    return [...list].sort((a, b) => (a.net_salary - b.net_salary) * dir);
  });

  protected readonly pagedItems = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredItems().slice(start, start + this.pageSize);
  });

  protected toggleSortThp(): void {
    this.sortAsc.update((v) => !v);
  }

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadPayroll();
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
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadPayroll();
  }

  protected async loadPayroll(
    isRetry = false,
    preferredRunId?: string | null,
  ): Promise<void> {
    if (isRetry) {
      this.retrying.set(true);
    } else if (this.runs().length === 0 && !preferredRunId) {
      this.viewState.set('loading');
    }

    try {
      const profile =
        getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
      this.reloadTracker.markLoaded(profile?.id ?? null);
      const companyId = profile?.company_id;
      if (!companyId) {
        this.viewState.set('error');
        this.errorMessage.set('Profil tidak terhubung dengan perusahaan.');
        return;
      }

      const runs = await this.adminData.getPayrollRuns(companyId);
      this.runs.set(runs);

      if (runs.length === 0) {
        this.selectedRun.set(null);
        this.items.set([]);
        this.focusedItem.set(null);
        this.itemsError.set(null);
        this.viewState.set('empty');
        return;
      }

      const targetRun =
        (preferredRunId ? runs.find((r) => r.id === preferredRunId) : undefined) ??
        (this.selectedRun() ? runs.find((r) => r.id === this.selectedRun()!.id) : undefined) ??
        runs[0];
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
    this.itemsError.set(null);
    this.loadingItems.set(true);
    try {
      const items = await this.adminData.getPayrollItems(run.id);
      this.items.set(items);
      if (items.length > 0) {
        this.focusItem(items[0]);
      } else {
        this.focusedItem.set(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca payroll_items.';
      this.items.set([]);
      this.focusedItem.set(null);
      this.itemsError.set(msg);
      this.toastService.error(msg);
    } finally {
      this.loadingItems.set(false);
    }
  }

  protected focusItem(item: PayrollItemWithEmployee): void {
    this.focusedItem.set(item);
    this.editOvertimeBonus.set(item.overtime_bonus ?? 0);
    this.editOtherDeductions.set(item.other_deductions ?? 0);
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

  protected onMonthChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(val) && val >= 1 && val <= 12) {
      this.selectedMonth.set(val);
    }
  }

  protected onYearChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value);
    if (Number.isFinite(val) && val >= 2000) {
      this.selectedYear.set(val);
    }
  }

  protected onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected async onGeneratePayrollRun(): Promise<void> {
    this.generating.set(true);
    try {
      const month = this.selectedMonth();
      const year = this.selectedYear();
      const createdRunId = await this.adminData.generatePayrollRun(month, year);
      await this.loadPayroll(false, createdRunId);
      this.toastService.success(
        `Siklus gaji ${formatPeriodId(month, year)} berhasil dibuat via RPC.`,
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
    const overtime = Math.max(0, Number(this.editOvertimeBonus()) || 0);
    const otherDeductions = Math.max(0, Number(this.editOtherDeductions()) || 0);

    this.savingItem.set(true);
    try {
      await this.adminData.updatePayrollItemAdjustment(
        item.id,
        overtime,
        otherDeductions,
      );

      const profile =
        getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
      const companyId = profile?.company_id ?? item.company_id;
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
      } else {
        this.toastService.warning('Penyesuaian tersimpan, namun sesi perusahaan belum terbaca.');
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
      await this.loadPayroll(false, run.id);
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
