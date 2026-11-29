import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  ReimbursementWithEmployee,
} from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { formatDateId, formatRupiah } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { SegmentedTabsComponent } from '../../shared/ui/segmented-tabs/segmented-tabs';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * AdminReimbursementsPageComponent (/admin/reimbursements) — FigCraft `Admin/Reimbursements/Verification` (9577).
 * Uses exact Phase 2 `reimbursements` columns:
 * id, company_id, employee_id, title, category, amount, receipt_url, status, reviewed_by, payroll_item_id, created_at.
 */
@Component({
  selector: 'mnk-admin-reimbursements-page',
  imports: [
    FormsModule,
    ButtonDirective,
    IconComponent,
    SegmentedTabsComponent,
    StateContainerComponent,
    StatusChipComponent,
    ModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
        Verifikasi Klaim Reimbursement
      </h1>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="card"
        [skeletonCount]="3"
        emptyTitle="Tidak ada klaim reimbursement"
        emptyDescription="Pengajuan klaim operasional karyawan akan muncul di antrean verifikasi ini."
        emptyCtaLabel="Muat Ulang Antrean"
        emptyIllustration="assets/illustrations/illust-empty-reimbursements.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadClaims(true)"
        (retry)="loadClaims(true)"
      >
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <!-- Left: Queue Panel (FigCraft 9962) -->
          <section class="rounded-xl border border-zinc-200 bg-white lg:col-span-4">
            <div class="border-b border-zinc-200 p-4">
              <h2 class="text-base font-medium text-zinc-950">Antrean Klaim</h2>
              <div class="mt-3">
                <mnk-segmented-tabs
                  [items]="filterTabs"
                  [activeValue]="statusFilter()"
                  ariaLabel="Filter status klaim"
                  (valueChange)="statusFilter.set($event)"
                />
              </div>
            </div>

            <div class="max-h-[640px] space-y-2 overflow-y-auto p-3">
              @for (claim of filteredClaims(); track claim.id) {
                <button
                  type="button"
                  (click)="selectClaim(claim)"
                  [class]="
                    selectedClaim()?.id === claim.id
                      ? 'border-zinc-950 bg-zinc-50'
                      : 'border-zinc-200 bg-white hover:bg-zinc-50'
                  "
                  class="w-full rounded-lg border p-3.5 text-left transition-colors"
                >
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-medium text-zinc-950">
                        {{ claim.employees?.full_name ?? 'Karyawan' }}
                      </p>
                      <p class="truncate text-xs text-zinc-500">
                        {{ claim.employees?.departments?.name ?? 'Umum' }}
                      </p>
                    </div>
                    <span class="fintech-number shrink-0 text-sm font-medium text-zinc-950">
                      {{ formatRupiah(claim.amount) }}
                    </span>
                  </div>
                  <div class="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <span class="truncate text-zinc-600">{{ claim.title }}</span>
                    @if (claim.status === 'pending') {
                      <span class="shrink-0 text-zinc-500">{{ formatDate(claim.created_at) }}</span>
                    } @else {
                      <mnk-status-chip [status]="claim.status" />
                    }
                  </div>
                </button>
              } @empty {
                <p class="p-6 text-center text-xs text-zinc-500">
                  Tidak ada klaim untuk filter ini.
                </p>
              }
            </div>
          </section>

          <!-- Middle: Detail Panel (FigCraft 9994) -->
          @if (selectedClaim(); as claim) {
            <section class="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white lg:col-span-4">
              <div class="space-y-5 p-5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-xs text-zinc-500">
                    {{ claim.id.slice(0, 8).toUpperCase() }}
                  </span>
                  <mnk-status-chip [status]="claim.status" />
                </div>

                <div>
                  <h2 class="text-lg font-medium text-zinc-950">{{ claim.title }}</h2>
                  <div class="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      Nominal Pengajuan
                    </p>
                    <p class="fintech-number mt-1 text-2xl font-medium text-zinc-950">
                      {{ formatRupiah(claim.amount) }}
                    </p>
                  </div>
                </div>

                <dl class="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      PENGAJU
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">
                      {{ claim.employees?.full_name ?? '—' }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      DEPARTEMEN
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">
                      {{ claim.employees?.departments?.name ?? '—' }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      TANGGAL PENGAJUAN
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">
                      {{ formatDate(claim.created_at) }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      KATEGORI
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">{{ claim.category }}</dd>
                  </div>
                </dl>

                <!-- 4-Step Vertical Status Timeline (FigCraft 9577) -->
                <div class="border-t border-zinc-200 pt-4">
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    RIWAYAT STATUS
                  </p>
                  <ol class="mt-3 space-y-3 border-l border-zinc-200 pl-4 text-xs">
                    <li class="relative">
                      <span class="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-white" aria-hidden="true"></span>
                      <p class="font-medium text-zinc-950">Klaim diajukan karyawan</p>
                      <p class="text-zinc-500">{{ formatDate(claim.created_at) }}</p>
                    </li>
                    <li class="relative">
                      <span class="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-white" aria-hidden="true"></span>
                      <p class="font-medium text-zinc-950">Berkas &amp; lampiran struk terunggah</p>
                    </li>
                    <li class="relative">
                      <span
                        [class]="
                          claim.status === 'rejected'
                            ? 'bg-red-600'
                            : claim.status === 'pending'
                              ? 'bg-amber-500'
                              : 'bg-emerald-600'
                        "
                        class="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full ring-2 ring-white"
                        aria-hidden="true"
                      ></span>
                      <p class="font-medium text-zinc-950">
                        {{
                          claim.status === 'pending'
                            ? 'Menunggu verifikasi HR Admin'
                            : claim.status === 'rejected'
                              ? 'Ditolak oleh HR Admin'
                              : 'Disetujui oleh HR Admin'
                        }}
                      </p>
                    </li>
                    <li class="relative">
                      <span
                        [class]="claim.status === 'paid' ? 'bg-emerald-600' : 'bg-zinc-300'"
                        class="absolute top-1 -left-[21px] h-2.5 w-2.5 rounded-full ring-2 ring-white"
                        aria-hidden="true"
                      ></span>
                      <p [class]="claim.status === 'paid' ? 'text-zinc-950' : 'text-zinc-500'" class="font-medium">
                        {{ claim.status === 'paid' ? 'Dibayarkan pada siklus gaji' : 'Masuk perhitungan payroll' }}
                      </p>
                    </li>
                  </ol>
                </div>
              </div>

              @if (claim.status === 'pending') {
                <div class="flex items-center gap-3 border-t border-zinc-200 bg-zinc-50 p-4">
                  <button
                    type="button"
                    mnkBtn="destructiveSoft"
                    size="md"
                    [disabled]="acting()"
                    (click)="openRejectModal()"
                    class="flex-1"
                  >
                    <mnk-icon name="times-circle" size="sm" />
                    <span>Tolak Klaim</span>
                  </button>
                  <button
                    type="button"
                    mnkBtn="brandApprove"
                    size="md"
                    [disabled]="acting()"
                    (click)="approveClaim(claim)"
                    class="flex-1"
                  >
                    <mnk-icon name="check-circle" size="sm" />
                    <span>{{ acting() ? 'Memproses...' : 'Setujui Klaim' }}</span>
                  </button>
                </div>
              }
            </section>

            <!-- Right: Receipt Viewer Panel (FigCraft 10035) -->
            <section class="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white lg:col-span-4">
              <div class="border-b border-zinc-200 p-4">
                <h2 class="text-sm font-semibold text-zinc-950">Bukti Struk</h2>
                <p class="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                  {{ claim.receipt_url }}
                </p>
              </div>

              <div class="flex min-h-[360px] flex-1 items-center justify-center overflow-hidden bg-zinc-100 p-4">
                @if (receiptLoading()) {
                  <p class="text-xs text-zinc-500">Memuat tautan terenkripsi...</p>
                } @else if (receiptUrl()) {
                  <img
                    [src]="receiptUrl()!"
                    alt="Foto bukti struk reimbursement"
                    [style.transform]="'scale(' + receiptZoom() + ') rotate(' + receiptRotation() + 'deg)'"
                    class="max-h-[420px] w-auto rounded-lg border border-zinc-200 bg-white object-contain transition-transform"
                  />
                } @else {
                  <p class="text-center text-xs text-zinc-500">
                    Pratinjau foto struk tidak tersedia atau path tidak ditemukan.
                  </p>
                }
              </div>

              <div class="flex items-center justify-between gap-2 border-t border-zinc-200 p-3 text-xs">
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    (click)="adjustZoom(-0.2)"
                    class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    &minus;
                  </button>
                  <span class="font-mono tabular-nums text-zinc-600">
                    {{ Math.round(receiptZoom() * 100) }}%
                  </span>
                  <button
                    type="button"
                    (click)="adjustZoom(0.2)"
                    class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    +
                  </button>
                </div>

                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="rotateReceipt()"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    <mnk-icon name="refresh" size="xs" />
                    <span>Putar</span>
                  </button>
                  <button
                    type="button"
                    [disabled]="!receiptUrl()"
                    (click)="fullscreenReceiptOpen.set(true)"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                  >
                    <mnk-icon name="external-link" size="xs" />
                    <span>Layar Penuh</span>
                  </button>
                </div>
              </div>
            </section>
          }
        </div>
      </mnk-state-container>
    </div>

    <!-- Modal Konfirmasi Penolakan -->
    <mnk-modal
      [open]="rejectModalOpen()"
      title="Tolak Klaim Reimbursement"
      (closed)="rejectModalOpen.set(false)"
    >
      <div class="space-y-4">
        <div>
          <label for="reject-reason" class="block text-sm font-medium text-zinc-950">
            Catatan Penolakan <span class="text-red-600">*</span>
          </label>
          <textarea
            id="reject-reason"
            rows="3"
            [ngModel]="rejectionNoteInput()"
            (ngModelChange)="rejectionNoteInput.set($event)"
            placeholder="Foto struk buram & tanggal transaksi terpotong."
            class="mt-1.5 block w-full rounded-lg border border-zinc-200 bg-white p-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          ></textarea>
        </div>

        <div class="flex justify-end gap-2">
          <button
            type="button"
            (click)="rejectModalOpen.set(false)"
            class="inline-flex min-h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-100"
          >
            Batal
          </button>
          <button
            type="button"
            [disabled]="acting() || !rejectionNoteInput().trim()"
            (click)="submitRejection()"
            class="inline-flex min-h-10 items-center rounded-lg bg-red-700 px-4 text-sm font-medium text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ acting() ? 'Menolak...' : 'Konfirmasi Penolakan' }}
          </button>
        </div>
      </div>
    </mnk-modal>

    <!-- Modal Layar Penuh Struk (FigCraft 9577) -->
    <mnk-modal
      [open]="fullscreenReceiptOpen()"
      title="Pratinjau Struk Layar Penuh"
      [subtitle]="selectedClaim()?.title ?? ''"
      maxWidthClass="max-w-4xl"
      (closed)="fullscreenReceiptOpen.set(false)"
    >
      <div class="space-y-4">
        <div class="flex min-h-[420px] max-h-[70vh] items-center justify-center overflow-auto rounded-xl border border-zinc-200 bg-zinc-100 p-4">
          @if (receiptUrl()) {
            <img
              [src]="receiptUrl()!"
              alt="Foto bukti struk layar penuh"
              [style.transform]="'scale(' + receiptZoom() + ') rotate(' + receiptRotation() + 'deg)'"
              class="max-h-[62vh] w-auto rounded-lg border border-zinc-200 bg-white object-contain transition-transform"
            />
          } @else {
            <p class="text-xs text-zinc-500">Pratinjau struk belum tersedia.</p>
          }
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="adjustZoom(-0.2)"
              class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
            >
              &minus;
            </button>
            <span class="fintech-number text-zinc-600">{{ Math.round(receiptZoom() * 100) }}%</span>
            <button
              type="button"
              (click)="adjustZoom(0.2)"
              class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
            >
              +
            </button>
            <button
              type="button"
              (click)="rotateReceipt()"
              class="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <mnk-icon name="refresh" size="xs" />
              <span>Putar 90&deg;</span>
            </button>
          </div>
          <button type="button" mnkBtn="primary" size="sm" (click)="fullscreenReceiptOpen.set(false)">
            Tutup
          </button>
        </div>
      </div>
    </mnk-modal>
  `,
})
export class AdminReimbursementsPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly Math = Math;
  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDate = formatDateId;

  protected readonly filterTabs = [
    { label: 'Semua', value: 'all' as const },
    { label: 'Pending', value: 'pending' as const },
    { label: 'Disetujui', value: 'approved' as const },
    { label: 'Ditolak', value: 'rejected' as const },
  ];

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly acting = signal(false);
  protected readonly errorMessage = signal('Gagal memuat antrean klaim reimbursement.');

  protected readonly claims = signal<ReimbursementWithEmployee[]>([]);
  protected readonly statusFilter = signal<'all' | 'pending' | 'approved' | 'rejected'>('all');
  protected readonly selectedClaim = signal<ReimbursementWithEmployee | null>(null);

  protected readonly receiptUrl = signal<string | null>(null);
  protected readonly receiptLoading = signal(false);
  protected readonly receiptZoom = signal(1);
  protected readonly receiptRotation = signal(0);

  protected readonly rejectModalOpen = signal(false);
  protected readonly fullscreenReceiptOpen = signal(false);
  protected readonly rejectionNoteInput = signal('');

  protected readonly filteredClaims = computed(() => {
    const f = this.statusFilter();
    if (f === 'all') return this.claims();
    return this.claims().filter((c) => c.status === f);
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadClaims();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Admin', route: '/admin/dashboard' }, { label: 'Reimbursement' }],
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
      const companyId = profile?.company_id;
      if (!companyId) {
        this.viewState.set('error');
        return;
      }

      const claims = await this.adminData.getReimbursements(companyId);
      this.claims.set(claims);
      this.layoutContext.pendingReimbursementCount.set(
        claims.filter((c) => c.status === 'pending').length,
      );

      if (claims.length === 0) {
        this.selectedClaim.set(null);
        this.viewState.set('empty');
      } else {
        await this.selectClaim(claims[0]);
        this.viewState.set('ready');
      }

      if (isRetry) {
        this.toastService.success('Antrean klaim berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca tabel reimbursements.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected async selectClaim(claim: ReimbursementWithEmployee): Promise<void> {
    this.selectedClaim.set(claim);
    this.receiptZoom.set(1);
    this.receiptRotation.set(0);
    this.receiptUrl.set(null);

    if (!claim.receipt_url) return;

    this.receiptLoading.set(true);
    try {
      const url = await this.adminData.getReceiptSignedUrl(claim.receipt_url);
      this.receiptUrl.set(url);
    } catch {
      this.receiptUrl.set(null);
    } finally {
      this.receiptLoading.set(false);
    }
  }

  protected adjustZoom(delta: number): void {
    this.receiptZoom.update((z) => Math.min(2.2, Math.max(0.6, Number((z + delta).toFixed(1)))));
  }

  protected rotateReceipt(): void {
    this.receiptRotation.update((deg) => (deg + 90) % 360);
  }

  protected async approveClaim(claim: ReimbursementWithEmployee): Promise<void> {
    const reviewerId = this.authService.profile()?.id ?? null;

    this.acting.set(true);
    try {
      await this.adminData.approveReimbursement(claim.id);
      this.claims.update((list) =>
        list.map((c) => (c.id === claim.id ? { ...c, status: 'approved', reviewed_by: reviewerId } : c)),
      );
      const updated = this.claims().find((c) => c.id === claim.id) ?? null;
      this.selectedClaim.set(updated);
      this.layoutContext.pendingReimbursementCount.set(
        this.claims().filter((c) => c.status === 'pending').length,
      );
      this.toastService.success(
        `Klaim ${claim.employees?.full_name ?? ''} disetujui (${formatRupiah(claim.amount)}).`,
      );
    } catch (err) {
      this.toastService.error(err instanceof Error ? err.message : 'Gagal menyetujui klaim.');
    } finally {
      this.acting.set(false);
    }
  }

  protected openRejectModal(): void {
    this.rejectionNoteInput.set('');
    this.rejectModalOpen.set(true);
  }

  protected async submitRejection(): Promise<void> {
    const claim = this.selectedClaim();
    const reviewerId = this.authService.profile()?.id ?? null;
    if (!claim || !this.rejectionNoteInput().trim()) return;

    this.acting.set(true);
    try {
      await this.adminData.rejectReimbursement(claim.id);
      this.claims.update((list) =>
        list.map((c) => (c.id === claim.id ? { ...c, status: 'rejected', reviewed_by: reviewerId } : c)),
      );
      this.selectedClaim.set(this.claims().find((c) => c.id === claim.id) ?? null);
      this.layoutContext.pendingReimbursementCount.set(
        this.claims().filter((c) => c.status === 'pending').length,
      );
      this.rejectModalOpen.set(false);
      this.toastService.warning('Klaim reimbursement telah ditolak.');
    } catch (err) {
      this.toastService.error(err instanceof Error ? err.message : 'Gagal menolak klaim.');
    } finally {
      this.acting.set(false);
    }
  }
}
