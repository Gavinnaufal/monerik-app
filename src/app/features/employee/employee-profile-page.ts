import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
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
import { formatDateId, formatRupiah, getInitials, maskBankAccount } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * EmployeeProfilePageComponent (/employee/profile) — FigCraft:
 * `Employee/Profile/BankMasked - Mobile` (10984) & `Employee/Profile/Default - Desktop` (9363).
 * Uses exact Phase 2 `employees` columns:
 * id, company_id, profile_id, department_id, employee_code, full_name, job_title,
 * base_salary, bank_name, bank_account_number, bank_account_holder, status, joined_at, created_at.
 */
@Component({
  selector: 'mnk-employee-profile-page',
  imports: [ButtonDirective, IconComponent, StateContainerComponent, StatusChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4 lg:space-y-6">
      <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
        Profil &amp; Rekening
      </h1>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="profile"
        [skeletonCount]="2"
        emptyTitle="Data profil karyawan belum terhubung"
        emptyDescription="Hubungi Company Admin Anda untuk menautkan akun ke data karyawan di perusahaan."
        emptyCtaLabel="Muat Ulang Profil"
        emptyIllustration="assets/illustrations/illust-empty-employees.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadProfile(true)"
        (retry)="loadProfile(true)"
      >
        @if (employee(); as emp) {
          <div class="space-y-4">
            <!-- Top Identity Header Banner (FigCraft 9363) -->
            <section class="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
              <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div class="flex min-w-0 items-center gap-4">
                  <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-sm font-medium text-white">
                    {{ initials(emp.full_name) }}
                  </div>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h2 class="truncate text-base font-medium text-zinc-950">{{ emp.full_name }}</h2>
                      <mnk-status-chip [status]="emp.status" />
                    </div>
                    <p class="truncate text-xs text-zinc-500">
                      {{ emp.job_title }} &middot; {{ emp.departments?.name ?? 'Umum' }}
                    </p>
                  </div>
                </div>

                <dl class="grid grid-cols-2 gap-4 border-t border-zinc-200 pt-4 text-xs sm:grid-cols-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      ID KARYAWAN
                    </dt>
                    <dd class="mt-1 font-mono font-medium text-zinc-950">{{ emp.employee_code }}</dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      TANGGAL BERGABUNG
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">
                      {{ formatDate(emp.joined_at || emp.created_at) }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      SIKLUS PAYROLL
                    </dt>
                    <dd class="mt-1 font-medium text-zinc-950">Bulanan &middot; Tgl 25</dd>
                  </div>
                </dl>
              </div>
            </section>

            <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <!-- Left Col: Bank & Masking Card (FigCraft 9363) -->
              <section class="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 lg:col-span-6">
                <h2 class="text-sm font-medium text-zinc-950">Rekening Penerima Gaji</h2>

                <div class="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                  <p class="text-xs font-medium text-zinc-600">
                    Bank {{ emp.bank_name }} &middot; a.n. {{ emp.bank_account_holder || emp.full_name }}
                  </p>
                  <p class="mt-1.5 font-mono tabular-nums text-lg font-medium text-zinc-950">
                    {{ showFullBank() ? emp.bank_account_number : maskBank(emp.bank_account_number) }}
                  </p>

                  <div class="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      mnkBtn="secondary"
                      size="md"
                      (click)="showFullBank.set(!showFullBank())"
                      class="min-h-11"
                    >
                      <mnk-icon [name]="showFullBank() ? 'eye-slash' : 'eye'" size="sm" />
                      <span>{{ showFullBank() ? 'Sembunyikan' : 'Tampilkan' }}</span>
                    </button>
                    <button
                      type="button"
                      mnkBtn="secondary"
                      size="md"
                      (click)="copyBankAccount(emp.bank_account_number)"
                      class="min-h-11 text-emerald-700"
                    >
                      <mnk-icon name="copy" size="sm" />
                      <span>Salin Nomor Rekening</span>
                    </button>
                  </div>
                </div>
              </section>

              <!-- Right Col: Fixed Compensation Card (FigCraft 9363) -->
              <section class="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 lg:col-span-6">
                <h2 class="border-b border-zinc-200 pb-3 text-sm font-medium text-zinc-950">
                  Struktur Kompensasi Tetap
                </h2>

                <dl class="mt-4 space-y-3.5 text-sm">
                  <div class="flex items-center justify-between gap-2">
                    <dt class="text-zinc-600">Gaji Pokok Bulanan</dt>
                    <dd class="fintech-number font-medium text-zinc-950">
                      {{ formatRupiah(emp.base_salary) }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <dt class="text-zinc-600">Tunjangan Tetap</dt>
                    <dd class="fintech-number font-medium text-emerald-700">
                      +{{ formatRupiah(emp.fixed_allowance) }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                    <dt class="text-zinc-600">Potongan Tetap (BPJS &amp; Pajak)</dt>
                    <dd class="fintech-number font-medium text-red-700">
                      -{{ formatRupiah(emp.fixed_deduction) }}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        }
      </mnk-state-container>
    </div>
  `,
})
export class EmployeeProfilePageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly empData = inject(EmployeePortalDataService);
  private readonly toastService = inject(ToastService);

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDate = formatDateId;
  protected readonly maskBank = maskBankAccount;
  protected readonly initials = getInitials;

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat profil kepegawaian.');

  protected readonly employee = signal<EmployeeProfileWithDepartment | null>(null);
  protected readonly showFullBank = signal(false);

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadProfile();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Portal Karyawan' }, { label: 'Profil & Rekening' }],
      'Profil & Rekening',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadProfile();
  }

  protected async loadProfile(isRetry = false): Promise<void> {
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

      const emp = await this.empData.getOwnEmployeeProfile(profileId, isRetry);
      this.employee.set(emp);
      this.viewState.set(emp ? 'ready' : 'empty');

      if (isRetry && emp) {
        this.toastService.success('Profil & rekening berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca profil.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected async copyBankAccount(accountNumber: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(accountNumber);
    }
    this.toastService.success('Nomor rekening berhasil disalin ke clipboard.');
  }
}
