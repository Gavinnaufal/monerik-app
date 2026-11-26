import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { EmploymentType } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import {
  EmployeePayslipRow,
  EmployeePortalDataService,
  EmployeeProfileWithDepartment,
} from '../../core/services/employee-portal-data.service';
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

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  permanent: 'Karyawan Tetap',
  contract: 'Kontrak',
  intern: 'Magang / Intern',
};

/**
 * EmployeePayslipsPageComponent (/employee/payslips) — FigCraft:
 * `Employee/Payslips/ListAndDetail - Mobile` (10826) & `DefaultAndPrint - Desktop` (9230).
 * Reads `net_salary`, `ref_number`, `overtime_bonus`, `other_deductions`, and company letterhead
 * directly from PostgreSQL without performing payroll arithmetic in TypeScript.
 */
@Component({
  selector: 'mnk-employee-payslips-page',
  imports: [NgOptimizedImage, ButtonDirective, IconComponent, StateContainerComponent, StatusChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4 lg:space-y-6">
      <!-- Page Header (hidden on print) -->
      <div class="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
            Slip Gaji Saya
          </h1>
          <p class="mt-0.5 text-xs text-zinc-600 sm:text-sm">
            Riwayat slip gaji resmi berstatus Paid siap cetak (PDF Monokrom).
          </p>
        </div>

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
        emptyTitle="Belum ada slip gaji diterbitkan"
        emptyDescription="Slip gaji digital Anda akan otomatis muncul di sini setelah Company Admin menandai siklus gaji sebagai Paid."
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
                <h2 class="text-sm font-semibold text-zinc-950">Riwayat Slip Gaji</h2>
                <span class="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-xs font-medium text-zinc-950">
                  {{ currentYear() }}
                </span>
              </div>

              <div class="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                  SLIP TERBARU ({{ payslips().length }} DITERBITKAN)
                </p>
                <p class="mt-1 font-mono tabular-nums text-xl font-semibold text-zinc-950">
                  {{ formatRupiah(latestNetSalary()) }}
                </p>
              </div>

              <div class="mt-4 space-y-2">
                @for (item of payslips(); track item.id) {
                  <button
                    type="button"
                    (click)="selectedSlip.set(item)"
                    [class]="
                      selectedSlip()?.id === item.id
                        ? 'border-zinc-950 bg-zinc-100/80'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    "
                    class="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors"
                  >
                    <div>
                      <p class="text-sm font-semibold text-zinc-950">
                        {{ slipPeriodLabel(item) }}
                      </p>
                      <p class="font-mono text-xs text-zinc-500">{{ item.ref_number ?? '—' }}</p>
                    </div>
                    <p class="font-mono tabular-nums text-sm font-semibold text-zinc-950">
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
                      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-bold text-white print:border print:border-zinc-950 print:bg-white print:text-zinc-950">
                        {{ companyInitials() }}
                      </div>
                    }
                    <div>
                      <h2 class="text-base font-semibold text-zinc-950">{{ companyName() }}</h2>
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
                    <p class="mt-1 font-mono tabular-nums text-2xl font-semibold text-zinc-950">
                      {{ formatRupiah(slip.net_salary) }}
                    </p>
                  </div>
                  <div class="sm:border-l sm:border-zinc-200 sm:pl-4">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      TANGGAL PEMBAYARAN
                    </p>
                    <p class="mt-1 text-base font-semibold text-zinc-950">
                      {{ formatDate(slip.payroll_runs?.paid_at || slip.created_at) }}
                    </p>
                  </div>
                  <div class="sm:border-l sm:border-zinc-200 sm:pl-4">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      RUMUS TAKE HOME PAY
                    </p>
                    <p class="mt-1 text-xs leading-4 text-zinc-600">
                      (Pokok + Tunj. + Lembur + Reimb.) &minus; (Pot. Tetap + Pot. Lain)
                    </p>
                  </div>
                </div>

                <!-- Employee Identity Grid -->
                <dl class="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      NAMA &amp; NIP
                    </dt>
                    <dd class="mt-1 font-semibold text-zinc-950">{{ employee()?.full_name }}</dd>
                    <dd class="font-mono text-zinc-500">{{ employee()?.employee_code }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      JABATAN &amp; DIVISI
                    </dt>
                    <dd class="mt-1 font-semibold text-zinc-950">{{ employee()?.job_title }}</dd>
                    <dd class="text-zinc-500">{{ employee()?.departments?.name ?? '—' }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      STATUS KERJA
                    </dt>
                    <dd class="mt-1 font-semibold text-zinc-950">
                      {{ employmentTypeLabel(employee()?.employment_type) }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      REKENING PENERIMA
                    </dt>
                    <dd class="mt-1 font-semibold text-zinc-950">{{ slip.snapshot_bank_name }}</dd>
                    <dd class="font-mono tabular-nums text-zinc-600">
                      {{ maskBank(slip.snapshot_bank_account) }}
                    </dd>
                  </div>
                </dl>

                <!-- Earnings vs Deductions Breakdown (Pure DB columns, no client summation) -->
                <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <h3 class="border-b border-zinc-200 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-600">
                      PENDAPATAN
                    </h3>
                    <dl class="mt-3 space-y-2.5 text-sm">
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Gaji Pokok (base_salary)</dt>
                        <dd class="font-mono tabular-nums text-zinc-950">{{ formatRupiah(slip.base_salary) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Tunjangan Tetap (allowances)</dt>
                        <dd class="font-mono tabular-nums text-zinc-950">{{ formatRupiah(slip.allowances) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Lembur &amp; Bonus (overtime_bonus)</dt>
                        <dd class="font-mono tabular-nums text-zinc-950">{{ formatRupiah(slip.overtime_bonus) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Reimbursement Disetujui (reimbursement_total)</dt>
                        <dd class="font-mono tabular-nums text-emerald-700 print:text-zinc-950">
                          {{ formatRupiah(slip.reimbursement_total) }}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <h3 class="border-b border-zinc-200 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-600">
                      POTONGAN
                    </h3>
                    <dl class="mt-3 space-y-2.5 text-sm">
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Potongan Tetap (deductions)</dt>
                        <dd class="font-mono tabular-nums text-zinc-950">{{ formatRupiah(slip.deductions) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2">
                        <dt class="text-zinc-600">Potongan Lainnya (other_deductions)</dt>
                        <dd class="font-mono tabular-nums text-zinc-950">{{ formatRupiah(slip.other_deductions) }}</dd>
                      </div>
                      <div class="flex justify-between gap-2 border-t border-zinc-200 pt-2.5 text-xs text-zinc-500">
                        <dt>Tanggal Pembayaran</dt>
                        <dd class="font-medium text-zinc-950">
                          {{ formatDate(slip.payroll_runs?.paid_at || slip.created_at) }}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <!-- Highlight Bar -->
                <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 print:border-zinc-950 print:bg-zinc-100">
                  <span class="text-sm font-semibold text-emerald-700 print:text-zinc-950">
                    Take Home Pay Diterima (net_salary)
                  </span>
                  <span class="font-mono tabular-nums text-xl font-bold text-emerald-700 print:text-zinc-950">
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

  protected readonly employee = signal<EmployeeProfileWithDepartment | null>(null);
  protected readonly payslips = signal<EmployeePayslipRow[]>([]);
  protected readonly selectedSlip = signal<EmployeePayslipRow | null>(null);

  protected readonly currentYear = computed(() => {
    const first = this.payslips()[0];
    return first?.payroll_runs?.period_year ?? 2026;
  });

  protected readonly latestNetSalary = computed(() => this.payslips()[0]?.net_salary ?? 0);

  protected readonly companyName = computed(
    () => this.authService.company()?.name ?? this.layoutContext.activeCompany().name,
  );

  protected readonly companyIndustry = computed(
    () => this.authService.company()?.industry ?? this.layoutContext.activeCompany().industry ?? '',
  );

  protected readonly companyAddress = computed(
    () => this.authService.company()?.address ?? this.layoutContext.activeCompany().address ?? '',
  );

  protected readonly companyLogoUrl = computed(
    () => this.authService.company()?.logo_url ?? this.layoutContext.activeCompany().logo_url ?? null,
  );

  protected readonly companyInitials = computed(() => getInitials(this.companyName(), 'PT'));

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Portal Karyawan' }, { label: 'Slip Gaji' }],
      'Slip Gaji',
      null,
    );
    void this.loadPayslips();
  }

  protected employmentTypeLabel(type: EmploymentType | null | undefined): string {
    return EMPLOYMENT_TYPE_LABELS[type ?? 'permanent'] ?? 'Karyawan Tetap';
  }

  protected async loadPayslips(isRetry = false): Promise<void> {
    const profileId = this.authService.profile()?.id;
    if (!profileId) {
      this.viewState.set('error');
      this.errorMessage.set('Sesi karyawan belum ditemukan.');
      return;
    }

    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const emp = await this.empData.getOwnEmployeeProfile(profileId);
      this.employee.set(emp);
      if (!emp) {
        this.payslips.set([]);
        this.selectedSlip.set(null);
        this.viewState.set('empty');
        return;
      }

      const slips = await this.empData.getOwnPaidPayslips(emp.id);
      this.payslips.set(slips);
      this.selectedSlip.set(slips[0] ?? null);
      this.viewState.set(slips.length === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Daftar slip gaji berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca payroll_items.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected slipPeriodLabel(slip: EmployeePayslipRow): string {
    if (slip.payroll_runs) {
      return formatPeriodId(slip.payroll_runs.period_month, slip.payroll_runs.period_year);
    }
    return formatDateId(slip.created_at);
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
