import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { PaidPayslipRpcRow } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import { EmployeePortalDataService } from '../../core/services/employee-portal-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import {
  formatDateId,
  formatPeriodId,
  formatRupiah,
  getInitials,
  maskBankAccount,
} from '../../core/utils/formatters';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * EmployeePayslipsPageComponent (/employee/payslips) — FigCraft:
 * `Employee/Payslips/ListAndDetail - Mobile` (10826) & `DefaultAndPrint - Desktop` (9230).
 * Reads paid payslips directly from `get_my_paid_payslips()` RPC (period, paid_at, ref_number,
 * net_salary, and company letterhead) without performing payroll arithmetic in TypeScript.
 */
@Component({
  selector: 'mnk-employee-payslips-page',
  imports: [NgOptimizedImage, ButtonDirective, IconComponent, StateContainerComponent, StatusChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4 lg:space-y-6">
      <!-- Page Header (hidden on print) -->
      <div class="no-print flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Slip Gaji Saya
        </h1>

        @if (selectedSlip()) {
          <div class="flex items-center gap-2">
            <button type="button" mnkBtn="secondary" size="md" (click)="printSlip()" class="min-h-11">
              <mnk-icon name="print" size="sm" />
              <span>Cetak</span>
            </button>
            <button type="button" mnkBtn="primary" size="md" (click)="printSlip()" class="min-h-11">
              <mnk-icon name="file-pdf" size="sm" />
              <span>Unduh PDF</span>
            </button>
          </div>
        }
      </div>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="card"
        [skeletonCount]="2"
        [emptyTitle]="emptyTitle()"
        [emptyDescription]="emptyDescription()"
        emptyCtaLabel="Muat Ulang Slip"
        emptyIllustration="assets/illustrations/illust-empty-payslips.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadPayslips(true)"
        (retry)="loadPayslips(true)"
      >
        @if (selectedSlip(); as slip) {
          <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <!-- Left: History Panel (4 cols on desktop, stacked below on mobile) -->
            <section class="no-print order-2 rounded-xl border border-zinc-200 bg-white p-4 lg:order-1 lg:col-span-4">
              <div class="flex items-center justify-between gap-2">
                <h2 class="text-sm font-medium text-zinc-950">Riwayat Slip Gaji</h2>
                <span class="fintech-number rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-950">
                  {{ currentYear() }}
                </span>
              </div>

              <div class="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  SLIP TERBARU ({{ payslips().length }} DITERBITKAN)
                </p>
                <p class="fintech-number mt-1 text-xl font-medium text-zinc-950">
                  {{ formatRupiah(latestNetSalary()) }}
                </p>
              </div>

              <div class="mt-4 space-y-2">
                @for (item of payslips(); track item.payroll_item_id) {
                  <button
                    type="button"
                    (click)="selectedSlip.set(item)"
                    [class]="
                      selectedSlip()?.payroll_item_id === item.payroll_item_id
                        ? 'border-zinc-950 bg-zinc-50'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    "
                    class="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors"
                  >
                    <div>
                      <p class="text-sm font-medium text-zinc-950">
                        {{ slipPeriodLabel(item) }}
                      </p>
                      <p class="font-mono text-xs text-zinc-500">{{ item.ref_number ?? '—' }}</p>
                    </div>
                    <p class="fintech-number text-sm font-medium text-zinc-950">
                      {{ formatRupiah(item.net_salary) }}
                    </p>
                  </button>
                }
              </div>
            </section>

            <!-- Right: Printable Slip Sheet (8 cols on desktop) -->
            <article class="order-1 overflow-hidden rounded-xl border border-zinc-200 bg-white lg:order-2 lg:col-span-8">
              <div class="space-y-6 p-5 sm:p-8">
                <!-- Company Letterhead -->
                <header class="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-start">
                  <div class="flex items-start gap-3">
                    @if (companyLogoUrl()) {
                      <img
                        [src]="companyLogoUrl()!"
                        [alt]="'Logo ' + companyName()"
                        class="h-10 w-10 shrink-0 rounded-lg border border-zinc-200 bg-white object-contain p-1"
                      />
                    } @else {
                      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-medium text-white print:border print:border-zinc-950 print:bg-white print:text-zinc-950">
                        {{ companyInitials() }}
                      </div>
                    }
                    <div>
                      <h2 class="text-base font-medium text-zinc-950">{{ companyName() }}</h2>
                      <p class="mt-0.5 text-xs text-zinc-600">
                        {{ companyAddress() || companyIndustry() || 'Dokumen Slip Gaji Resmi Perusahaan' }}
                      </p>
                    </div>
                  </div>

                  <div class="flex flex-col items-start gap-1.5 sm:items-end">
                    <mnk-status-chip status="paid" customLabel="Lunas · Paid" />
                    <p class="font-mono text-xs text-zinc-600">
                      {{ slip.ref_number ?? '—' }} &bull; {{ slipPeriodLabel(slip) }}
                    </p>
                  </div>
                </header>

                <!-- Hero Financial Strip -->
                <div class="grid grid-cols-1 gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-3">
                  <div>
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      TAKE HOME PAY (GAJI BERSIH)
                    </p>
                    <p class="fintech-number mt-1 text-2xl font-semibold text-zinc-950">
                      {{ formatRupiah(slip.net_salary) }}
                    </p>
                  </div>
                  <div class="sm:border-l sm:border-zinc-200 sm:pl-4">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      REIMBURSEMENT DISETUJUI
                    </p>
                    <p class="fintech-number mt-1 text-xl font-medium text-emerald-700 print:text-zinc-950">
                      {{ formatRupiah(slip.reimbursement_total, true) }}
                    </p>
                  </div>
                  <div class="sm:border-l sm:border-zinc-200 sm:pl-4">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      TANGGAL PEMBAYARAN
                    </p>
                    <p class="mt-1 text-base font-medium text-zinc-950">
                      {{ formatDate(slip.paid_at) }}
                    </p>
                  </div>
                </div>

                <!-- Employee Identity Grid -->
                <dl class="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      NAMA &amp; NIP
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">{{ slip.employee_name }}</dd>
                    <dd class="font-mono text-zinc-500">{{ slip.employee_code }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      JABATAN
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">{{ slip.job_title }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      PERIODE
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">{{ slipPeriodLabel(slip) }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      REKENING PENERIMA
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">{{ slip.snapshot_bank_name }}</dd>
                    <dd class="font-mono tabular-nums text-zinc-600">
                      {{ maskBank(slip.snapshot_bank_account) }}
                    </dd>
                  </div>
                </dl>

                <!-- Earnings vs Deductions Breakdown (Pure DB columns, FigCraft 9230 clean labels) -->
                <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h3 class="border-b border-zinc-200 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      PENDAPATAN
                    </h3>
                    <dl class="mt-3 space-y-2.5 text-sm">
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Gaji Pokok</dt>
                        <dd class="fintech-number text-zinc-950">{{ formatRupiah(slip.base_salary) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Tunjangan Tetap</dt>
                        <dd class="fintech-number text-zinc-950">{{ formatRupiah(slip.allowances) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Lembur &amp; Bonus</dt>
                        <dd class="fintech-number text-zinc-950">{{ formatRupiah(slip.overtime_bonus) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Reimbursement Disetujui</dt>
                        <dd class="fintech-number text-emerald-700 print:text-zinc-950">
                          {{ formatRupiah(slip.reimbursement_total) }}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <h3 class="border-b border-zinc-200 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      POTONGAN
                    </h3>
                    <dl class="mt-3 space-y-2.5 text-sm">
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Potongan Tetap (BPJS &amp; Pajak)</dt>
                        <dd class="fintech-number text-zinc-950">{{ formatRupiah(slip.deductions) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Potongan Lainnya</dt>
                        <dd class="fintech-number text-zinc-950">{{ formatRupiah(slip.other_deductions) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2 border-t border-zinc-200 pt-2.5 text-xs text-zinc-500">
                        <dt>Tanggal Pembayaran</dt>
                        <dd class="font-medium text-zinc-950">
                          {{ formatDate(slip.paid_at) }}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <!-- Highlight Bar (SemiBold allowed strictly on Take Home Pay per AGENTS.md) -->
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 print:border-zinc-950 print:bg-zinc-100">
                  <span class="text-sm font-medium text-emerald-700 print:text-zinc-950">
                    Take Home Pay Diterima
                  </span>
                  <span class="fintech-number text-xl font-semibold text-emerald-700 print:text-zinc-950">
                    {{ formatRupiah(slip.net_salary) }}
                  </span>
                </div>
              </div>

              <!-- Official Footer with Monochrome Monerik Lockup -->
              <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-5 py-3.5 text-xs text-zinc-600 sm:px-8">
                <div class="flex items-center gap-2.5">
                  <img
                    ngSrc="assets/brand/monerik-lockup-mono.svg"
                    alt="Monerik"
                    width="88"
                    height="20"
                    class="h-4 w-auto"
                  />
                  <span>Siap cetak (Save as PDF Monochrome) &bull; Sah tanpa tanda tangan basah</span>
                </div>
                <span class="font-mono text-zinc-500">NO. REF: {{ slip.ref_number ?? '—' }}</span>
              </footer>
            </article>
          </div>
        }
      </mnk-state-container>
    </div>
  `,
})
export class EmployeePayslipsPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly empData = inject(EmployeePortalDataService);
  private readonly toastService = inject(ToastService);

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDate = formatDateId;
  protected readonly maskBank = maskBankAccount;

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat riwayat slip gaji Anda.');
  protected readonly emptyTitle = signal('Belum ada slip gaji yang diterbitkan.');
  protected readonly emptyDescription = signal(
    'Slip gaji digital Anda akan otomatis muncul di sini setelah Company Admin menandai siklus gaji sebagai Paid.',
  );

  protected readonly payslips = signal<PaidPayslipRpcRow[]>([]);
  protected readonly selectedSlip = signal<PaidPayslipRpcRow | null>(null);

  protected readonly currentYear = computed(() => {
    const first = this.payslips()[0];
    return first?.period_year ?? 2026;
  });

  protected readonly latestNetSalary = computed(() => this.payslips()[0]?.net_salary ?? 0);

  protected readonly companyName = computed(
    () =>
      this.selectedSlip()?.company_name ??
      this.authService.company()?.name ??
      this.layoutContext.activeCompany().name,
  );

  protected readonly companyIndustry = computed(
    () => this.authService.company()?.industry ?? this.layoutContext.activeCompany().industry ?? '',
  );

  protected readonly companyAddress = computed(
    () =>
      this.selectedSlip()?.company_address ??
      this.authService.company()?.address ??
      this.layoutContext.activeCompany().address ??
      '',
  );

  protected readonly companyLogoUrl = computed(
    () =>
      this.selectedSlip()?.company_logo_url ??
      this.authService.company()?.logo_url ??
      this.layoutContext.activeCompany().logo_url ??
      null,
  );

  protected readonly companyInitials = computed(() => getInitials(this.companyName(), 'PT'));

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadPayslips();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Portal Karyawan' }, { label: 'Slip Gaji' }],
      'Slip Gaji',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadPayslips();
  }

  protected async loadPayslips(isRetry = false): Promise<void> {
    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const profile =
        getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
      this.reloadTracker.markLoaded(profile?.id ?? null);
      const profileId = profile?.id;
      if (!profileId) {
        this.viewState.set('error');
        this.errorMessage.set('Sesi karyawan belum ditemukan.');
        return;
      }

      const slips = await this.empData.getOwnPaidPayslips();
      this.payslips.set(slips);
      this.selectedSlip.set(slips[0] ?? null);

      if (slips.length === 0) {
        const emp = await this.empData.getOwnEmployeeProfile(profileId, isRetry);
        if (!emp) {
          this.emptyTitle.set('Akun belum tertaut ke data karyawan');
          this.emptyDescription.set('Akun Anda belum tertaut ke data karyawan. Hubungi HR/Admin.');
        } else {
          this.emptyTitle.set('Belum ada slip gaji yang diterbitkan.');
          this.emptyDescription.set(
            'Slip gaji digital Anda akan otomatis muncul di sini setelah Company Admin menandai siklus gaji sebagai Paid.',
          );
        }
        this.viewState.set('empty');
      } else {
        this.viewState.set('ready');
      }

      if (isRetry) {
        this.toastService.success('Daftar slip gaji berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal memuat slip gaji.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected slipPeriodLabel(slip: PaidPayslipRpcRow): string {
    return formatPeriodId(slip.period_month, slip.period_year);
  }

  protected printSlip(): void {
    const slip = this.selectedSlip();
    if (!slip) return;
    this.toastService.info(`Menyiapkan kop slip gaji monokrom ${slip.ref_number ?? ''}.`);
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }
}
