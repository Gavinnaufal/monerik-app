import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Reimbursement, ReimbursementStatus } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import {
  EmployeePortalDataService,
  EmployeeProfileWithDepartment,
} from '../../core/services/employee-portal-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { formatDateId, formatRupiah } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { FileDropzoneComponent } from '../../shared/ui/file-dropzone/file-dropzone';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { RupiahInputDirective } from '../../shared/ui/rupiah-input/rupiah-input.directive';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { SegmentedTabItem, SegmentedTabsComponent } from '../../shared/ui/segmented-tabs/segmented-tabs';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

const CLAIM_CATEGORIES = [
  'Transport Klien',
  'Perjalanan Dinas',
  'Perlengkapan Kerja',
  'Konsumsi Lembur',
  'Kesehatan & Operasional',
] as const;

type ClaimFilterValue = 'all' | ReimbursementStatus;

/**
 * EmployeeReimbursementsPageComponent (/employee/reimbursements) — FigCraft Page 09:
 * `Employee/Reimbursements/Default - Desktop` (9292) & `ListAndSubmit - Mobile` (10907),
 * using Page 04 components (`<mnk-file-dropzone>`, `<mnk-segmented-tabs>`, `[mnkBtn]`, `<mnk-icon>`).
 */
@Component({
  selector: 'mnk-employee-reimbursements-page',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    FileDropzoneComponent,
    IconComponent,
    ModalComponent,
    RupiahInputDirective,
    SegmentedTabsComponent,
    StateContainerComponent,
    StatusChipComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Reimbursement Saya
        </h1>

        <div class="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-950">
          <mnk-icon name="calendar" size="sm" class="text-emerald-600" />
          <span>Siklus Payroll: Tgl 25 Bulanan</span>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Submit New Claim Card (FigCraft 9292 SubmitClaimPanel) -->
        <section class="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5">
          <h2 class="border-b border-zinc-200 pb-3 text-lg font-medium text-zinc-950">
            Ajukan Klaim Baru
          </h2>

          <form [formGroup]="claimForm" (ngSubmit)="submitClaim()" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="clm-title" class="block text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                JUDUL KLAIM <span class="text-red-600">*</span>
              </label>
              <input
                id="clm-title"
                type="text"
                formControlName="title"
                placeholder="Transport Klien Jakarta"
                class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-950 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label for="clm-category" class="block text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                KATEGORI <span class="text-red-600">*</span>
              </label>
              <select
                id="clm-category"
                formControlName="category"
                class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-[13px] text-zinc-950 focus:border-emerald-600 focus:outline-none"
              >
                @for (cat of categories; track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </div>

            <!-- Currency Input with auto Rupiah formatting -->
            <div>
              <label for="clm-amount" class="block text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                NOMINAL PENGAJUAN <span class="text-red-600">*</span>
              </label>
              <input
                id="clm-amount"
                type="text"
                inputmode="numeric"
                mnkRupiahInput
                formControlName="amount"
                placeholder="Rp 0"
                [attr.aria-invalid]="claimForm.controls.amount.invalid && claimForm.controls.amount.touched"
                [class]="
                  claimForm.controls.amount.invalid && claimForm.controls.amount.touched
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-zinc-200 focus:border-emerald-600'
                "
                class="fintech-number mt-1.5 block h-11 w-full rounded-lg border bg-white px-3 text-right text-sm font-medium text-zinc-950 focus:outline-none"
              />
              @if (claimForm.controls.amount.invalid && claimForm.controls.amount.touched) {
                <p role="alert" class="mt-1 text-xs text-red-700">
                  Nominal klaim minimal Rp 1.000.
                </p>
              }
            </div>

            <!-- File Dropzone matching FigCraft FileUpload/Dropzone/Default (1520) -->
            <div>
              <label for="clm-receipt" class="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600">
                LAMPIRAN STRUK PEMBAYARAN <span class="text-red-600">*</span>
              </label>
              <mnk-file-dropzone
                inputId="clm-receipt"
                [fileName]="selectedFile()?.name ?? ''"
                (fileSelected)="selectedFile.set($event)"
              />
            </div>

            <button
              type="submit"
              mnkBtn="primary"
              size="lg"
              [block]="true"
              [disabled]="submitting() || !employee()"
            >
              @if (submitting()) {
                <mnk-icon name="spinner" size="sm" [spin]="true" />
                <span>Mengunggah &amp; Mengirim...</span>
              } @else {
                <span>Kirim Pengajuan Klaim</span>
              }
            </button>
          </form>
        </section>

        <!-- Right: KPI Row + History & Single Selected Claim Timeline (FigCraft 9292 & 1712) -->
        <section class="space-y-4 lg:col-span-7">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <article class="rounded-xl border border-zinc-200 bg-white p-4">
              <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                DISETUJUI &amp; DIBAYAR
              </p>
              <p class="fintech-number mt-1 text-lg font-medium text-emerald-700">
                {{ approvedCount() }} Klaim
              </p>
            </article>
            <article class="rounded-xl border border-zinc-200 bg-white p-4">
              <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                MENUNGGU VERIFIKASI
              </p>
              <p class="fintech-number mt-1 text-lg font-medium text-amber-700">
                {{ pendingCount() }} Klaim
              </p>
            </article>
            <article class="rounded-xl border border-zinc-200 bg-white p-4">
              <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                PERLU PERBAIKAN / DITOLAK
              </p>
              <p class="fintech-number mt-1 text-lg font-medium text-red-700">
                {{ rejectedCount() }} Klaim
              </p>
            </article>
          </div>

          <div class="rounded-xl border border-zinc-200 bg-white p-5">
            <div class="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 sm:flex-row sm:items-center">
              <h2 class="text-base font-medium text-zinc-950">Riwayat &amp; Status Klaim</h2>
              <mnk-segmented-tabs
                [items]="filterTabs"
                [activeValue]="statusFilter()"
                ariaLabel="Filter status riwayat klaim"
                (valueChange)="statusFilter.set($event)"
              />
            </div>

            <div class="mt-4">
              <mnk-state-container
                [state]="viewState()"
                skeletonVariant="card"
                [skeletonCount]="2"
                emptyTitle="Belum ada pengajuan reimbursement"
                emptyDescription="Gunakan formulir di samping untuk mengajukan klaim biaya kerja beserta foto struk."
                emptyCtaLabel="Muat Ulang Riwayat"
                emptyIllustration="assets/illustrations/illust-empty-reimbursements.svg"
                [errorMessage]="errorMessage()"
                [retrying]="retrying()"
                (emptyAction)="loadClaims(true)"
                (retry)="loadClaims(true)"
              >
                <div class="space-y-2.5">
                  @for (claim of filteredClaims(); track claim.id) {
                    <button
                      type="button"
                      (click)="selectedClaimId.set(claim.id)"
                      [class]="
                        activeClaim()?.id === claim.id
                          ? 'border-zinc-950 bg-zinc-50/70'
                          : 'border-zinc-200 bg-white hover:bg-zinc-50'
                      "
                      class="w-full rounded-xl border p-3.5 text-left transition-colors"
                    >
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="font-mono text-[11px] text-zinc-400">
                              {{ claim.id.slice(0, 8).toUpperCase() }}
                            </span>
                            <h3 class="truncate text-sm font-medium text-zinc-950">{{ claim.title }}</h3>
                          </div>
                          <p class="mt-0.5 text-xs text-zinc-500">
                            {{ formatDate(claim.created_at) }} &middot; {{ claim.category }}
                          </p>
                        </div>

                        <div class="flex items-center gap-3">
                          <span class="fintech-number text-sm font-medium text-zinc-950">
                            {{ formatRupiah(claim.amount) }}
                          </span>
                          <mnk-status-chip [status]="claim.status" />
                        </div>
                      </div>
                    </button>
                  } @empty {
                    <p class="py-8 text-center text-xs text-zinc-500">
                      Tidak ada klaim dengan status ini.
                    </p>
                  }
                </div>

                @if (activeClaim(); as detail) {
                  <div class="mt-5 border-t border-zinc-200 pt-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                        PROGRES VERIFIKASI &bull; {{ detail.title }}
                      </p>
                      @if (detail.receipt_url) {
                        <button
                          type="button"
                          mnkBtn="secondary"
                          size="sm"
                          (click)="openReceiptModal(detail)"
                        >
                          <mnk-icon name="eye" size="xs" />
                          <span>Lihat Struk</span>
                        </button>
                      }
                    </div>

                    <div class="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div class="flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-700">
                        <mnk-icon name="check-circle" size="xs" class="text-emerald-600" />
                        <span>Diajukan</span>
                      </div>
                      <div
                        [class]="
                          detail.status !== 'pending'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700'
                        "
                        class="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5"
                      >
                        <mnk-icon
                          [name]="detail.status !== 'pending' ? 'check-circle' : 'clock'"
                          size="xs"
                        />
                        <span>Ditinjau HR</span>
                      </div>
                      <div
                        [class]="
                          detail.status === 'rejected'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : detail.status === 'approved' || detail.status === 'paid'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-zinc-200 bg-white text-zinc-500'
                        "
                        class="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5"
                      >
                        <mnk-icon
                          [name]="
                            detail.status === 'rejected'
                              ? 'times-circle'
                              : detail.status === 'approved' || detail.status === 'paid'
                                ? 'check-circle'
                                : 'clock'
                          "
                          size="xs"
                        />
                        <span>{{ detail.status === 'rejected' ? 'Ditolak' : 'Disetujui' }}</span>
                      </div>
                      <div
                        [class]="
                          detail.status === 'paid'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-zinc-200 bg-white text-zinc-500'
                        "
                        class="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5"
                      >
                        <mnk-icon
                          [name]="detail.status === 'paid' ? 'check-circle' : 'clock'"
                          size="xs"
                        />
                        <span>{{ detail.status === 'paid' ? 'Dibayar' : 'Payroll' }}</span>
                      </div>
                    </div>
                  </div>
                }
              </mnk-state-container>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- Receipt Modal -->
    <mnk-modal
      [open]="receiptModalOpen()"
      title="Bukti Struk Klaim"
      [subtitle]="activeReceiptUrl()"
      maxWidthClass="max-w-lg"
      (closed)="receiptModalOpen.set(false)"
    >
      <div class="flex min-h-[260px] items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        @if (receiptLoading()) {
          <p class="text-xs text-zinc-500">Memuat struk...</p>
        } @else if (receiptPreviewUrl()) {
          <img
            [src]="receiptPreviewUrl()!"
            alt="Foto bukti struk"
            class="max-h-[400px] w-auto rounded object-contain"
          />
        } @else {
          <p class="text-xs text-zinc-500">Pratinjau struk tidak tersedia.</p>
        }
      </div>
    </mnk-modal>
  `,
})
export class EmployeeReimbursementsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly empData = inject(EmployeePortalDataService);
  private readonly toastService = inject(ToastService);

  protected readonly categories = CLAIM_CATEGORIES;
  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDate = formatDateId;

  protected readonly filterTabs: readonly SegmentedTabItem<ClaimFilterValue>[] = [
    { value: 'all', label: 'Semua' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Disetujui' },
    { value: 'rejected', label: 'Ditolak' },
  ];

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal('Gagal memuat riwayat reimbursement.');
  protected readonly statusFilter = signal<ClaimFilterValue>('all');

  protected readonly employee = signal<EmployeeProfileWithDepartment | null>(null);
  protected readonly claims = signal<Reimbursement[]>([]);
  protected readonly selectedClaimId = signal<string | null>(null);
  protected readonly selectedFile = signal<File | null>(null);

  protected readonly receiptModalOpen = signal(false);
  protected readonly receiptLoading = signal(false);
  protected readonly receiptPreviewUrl = signal<string | null>(null);
  protected readonly activeReceiptUrl = signal('');

  protected readonly approvedCount = computed(
    () => this.claims().filter((c) => c.status === 'approved' || c.status === 'paid').length,
  );

  protected readonly pendingCount = computed(
    () => this.claims().filter((c) => c.status === 'pending').length,
  );

  protected readonly rejectedCount = computed(
    () => this.claims().filter((c) => c.status === 'rejected').length,
  );

  protected readonly filteredClaims = computed(() => {
    const filter = this.statusFilter();
    if (filter === 'all') return this.claims();
    return this.claims().filter((c) => c.status === filter);
  });

  protected readonly activeClaim = computed<Reimbursement | null>(() => {
    const list = this.filteredClaims();
    const id = this.selectedClaimId();
    return list.find((c) => c.id === id) ?? list[0] ?? null;
  });

  protected readonly claimForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(4)]],
    category: ['Transport Klien', [Validators.required]],
    amount: [0, [Validators.required, Validators.min(1000)]],
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadClaims();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Portal Karyawan' }, { label: 'Reimbursement' }],
      'Reimbursement',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadClaims();
  }

  protected async loadClaims(isRetry = false): Promise<void> {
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
        return;
      }

      const [emp, list] = await Promise.all([
        this.empData.getOwnEmployeeProfile(profileId, isRetry),
        this.empData.getOwnReimbursements(),
      ]);
      this.employee.set(emp);
      if (!emp) {
        this.claims.set([]);
        this.viewState.set('empty');
        return;
      }

      this.claims.set(list);
      this.viewState.set(list.length === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Riwayat klaim berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca reimbursements.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected async submitClaim(): Promise<void> {
    const emp = this.employee();
    const file = this.selectedFile();
    if (!emp || this.claimForm.invalid || !file) {
      this.claimForm.markAllAsTouched();
      this.toastService.warning('Lengkapi judul klaim, kategori, nominal, dan unggah foto struk.');
      return;
    }

    this.submitting.set(true);
    const val = this.claimForm.getRawValue();

    try {
      const created = await this.empData.submitReimbursement({
        companyId: emp.company_id,
        employeeId: emp.id,
        title: val.title,
        category: val.category,
        amount: Number(val.amount),
        receiptFile: file,
      });

      this.claims.update((list) => [created, ...list]);
      this.viewState.set('ready');
      this.claimForm.reset({ title: '', category: 'Transport Klien', amount: 0 });
      this.selectedFile.set(null);
      this.toastService.success('Pengajuan reimbursement berhasil dikirim dan berstatus Pending.');
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Gagal mengunggah struk atau mengirim klaim.',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected async openReceiptModal(claim: Reimbursement): Promise<void> {
    this.activeReceiptUrl.set(claim.receipt_url);
    this.receiptPreviewUrl.set(null);
    this.receiptModalOpen.set(true);
    this.receiptLoading.set(true);

    try {
      const url = await this.empData.getReceiptSignedUrl(claim.receipt_url);
      this.receiptPreviewUrl.set(url);
    } catch {
      this.receiptPreviewUrl.set(null);
    } finally {
      this.receiptLoading.set(false);
    }
  }
}
