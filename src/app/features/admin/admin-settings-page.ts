import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Department } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import { CompanyAdminDataService } from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { getInitials } from '../../core/utils/formatters';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { ToastService } from '../../shared/ui/toast/toast.service';

/**
 * AdminSettingsPageComponent (/admin/settings) — FigCraft `Admin/Settings/CompanyAndDepartments` (9061).
 * Updates company profile exclusively via RPC `update_company_profile`.
 */
@Component({
  selector: 'mnk-admin-settings-page',
  imports: [ReactiveFormsModule, FormsModule, ButtonDirective, IconComponent, StateContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
        Pengaturan Perusahaan &amp; Departemen
      </h1>

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="profile"
        [skeletonCount]="2"
        emptyTitle="Data perusahaan belum tersedia"
        emptyDescription="Silakan muat ulang pengaturan perusahaan Anda."
        emptyCtaLabel="Muat Ulang"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="loadSettings(true)"
        (retry)="loadSettings(true)"
      >
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <!-- Card 1: Profil Perusahaan (FigCraft 9061) -->
          <section class="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 class="text-lg font-medium text-zinc-950">Profil Perusahaan</h2>

            <div class="mt-4 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                @if (profileForm.controls.logo_url.value) {
                  <img
                    [src]="profileForm.controls.logo_url.value"
                    [alt]="'Logo ' + profileForm.controls.name.value"
                    class="h-12 w-12 rounded-xl border border-zinc-200 bg-white object-contain p-1"
                  />
                } @else {
                  <div class="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-base font-medium text-emerald-700">
                    {{ companyInitials() }}
                  </div>
                }
                <span class="text-sm font-medium text-zinc-950">Logo / Inisial Perusahaan</span>
              </div>
              <button
                type="button"
                mnkBtn="secondary"
                size="sm"
                (click)="showLogoUrlInput.set(!showLogoUrlInput())"
              >
                <mnk-icon name="upload" size="xs" />
                <span>{{ showLogoUrlInput() ? 'Tutup URL' : 'Atur URL Logo' }}</span>
              </button>
            </div>

            <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="mt-5 space-y-4" novalidate>
              @if (showLogoUrlInput()) {
                <div>
                  <label for="set-logo-url" class="block text-[13px] font-medium text-zinc-950">
                    URL Logo Perusahaan (Opsional)
                  </label>
                  <input
                    id="set-logo-url"
                    type="url"
                    formControlName="logo_url"
                    placeholder="https://perusahaan.co.id/logo.png"
                    class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              }

              <div>
                <label for="set-company-name" class="block text-[13px] font-medium text-zinc-950">
                  Nama Perusahaan <span class="text-red-600">*</span>
                </label>
                <input
                  id="set-company-name"
                  type="text"
                  formControlName="name"
                  class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label for="set-industry" class="block text-[13px] font-medium text-zinc-950">
                  Bidang Usaha <span class="text-red-600">*</span>
                </label>
                <input
                  id="set-industry"
                  type="text"
                  formControlName="industry"
                  class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label for="set-address" class="block text-[13px] font-medium text-zinc-950">
                  Alamat Perusahaan (Untuk Kop Slip Gaji)
                </label>
                <textarea
                  id="set-address"
                  rows="2"
                  formControlName="address"
                  placeholder="Jl. Jend. Sudirman Kav. 45, Jakarta Selatan 12930"
                  class="mt-1.5 block w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                ></textarea>
              </div>

              <div
                [class]="activePlan() === 'starter' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'"
                class="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs"
              >
                <div>
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    Paket Aktif
                  </p>
                  <p class="mt-1 font-medium uppercase text-zinc-950">{{ activePlan() }}</p>
                </div>
                <div>
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    Kuota Maks. Karyawan
                  </p>
                  <p class="fintech-number mt-1 font-medium text-zinc-950">
                    {{ activePlan() === 'starter' ? activeMaxEmployees() + ' orang' : 'Tanpa Batas' }}
                  </p>
                </div>
                @if (activePlan() === 'starter') {
                  <div class="col-span-2 border-t border-zinc-200 pt-2.5 sm:col-span-1 sm:border-t-0 sm:pt-0">
                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                      Paket Pro / Business
                    </p>
                    <p class="mt-1 inline-flex items-center gap-1.5 font-medium text-zinc-600">
                      <mnk-icon name="clock" size="xs" class="text-zinc-500" />
                      <span>Segera Hadir</span>
                    </p>
                  </div>
                }
              </div>

              <button
                type="submit"
                mnkBtn="primary"
                size="md"
                [disabled]="savingProfile()"
              >
                @if (savingProfile()) {
                  <mnk-icon name="spinner" size="sm" [spin]="true" />
                  <span>Menyimpan...</span>
                } @else {
                  <span>Simpan Profil Perusahaan</span>
                }
              </button>
            </form>
          </section>

          <!-- Card 2: Manajemen Departemen (FigCraft 9061) -->
          <section class="rounded-xl border border-zinc-200 bg-white p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="text-lg font-medium text-zinc-950">
                Manajemen Departemen ({{ departments().length }} Aktif)
              </h2>
              <button
                type="button"
                mnkBtn="secondary"
                size="sm"
                (click)="showAddDeptRow.set(!showAddDeptRow())"
              >
                <mnk-icon name="plus" size="xs" />
                <span>Tambah Departemen</span>
              </button>
            </div>

            @if (showAddDeptRow()) {
              <div class="mt-4 flex gap-2">
                <input
                  type="text"
                  [ngModel]="newDeptName()"
                  (ngModelChange)="newDeptName.set($event)"
                  placeholder="Contoh: Engineering, Finance..."
                  aria-label="Nama departemen baru"
                  class="h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  mnkBtn="primary"
                  size="md"
                  [disabled]="addingDept() || !newDeptName().trim()"
                  (click)="addDepartment()"
                >
                  <span>{{ addingDept() ? 'Menambah...' : 'Simpan' }}</span>
                </button>
              </div>
            }

            <div class="mt-5 divide-y divide-zinc-200 rounded-lg border border-zinc-200">
              @for (dept of departments(); track dept.id) {
                <div class="flex items-center justify-between gap-3 px-4 py-3">
                  <span class="text-sm font-medium text-zinc-950">{{ dept.name }}</span>
                  <button
                    type="button"
                    (click)="removeDepartment(dept)"
                    [attr.aria-label]="'Hapus departemen ' + dept.name"
                    class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <mnk-icon name="trash" size="sm" />
                  </button>
                </div>
              } @empty {
                <p class="p-6 text-center text-xs text-zinc-500">
                  Belum ada departemen dibuat. Klik "+ Tambah Departemen" di atas.
                </p>
              }
            </div>
          </section>
        </div>
      </mnk-state-container>
    </div>
  `,
})
export class AdminSettingsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly savingProfile = signal(false);
  protected readonly addingDept = signal(false);
  protected readonly errorMessage = signal('Gagal memuat pengaturan perusahaan.');

  protected readonly departments = signal<Department[]>([]);
  protected readonly newDeptName = signal('');
  protected readonly showAddDeptRow = signal(false);
  protected readonly showLogoUrlInput = signal(false);

  protected readonly companyInitials = computed(() =>
    getInitials(this.profileForm.controls.name.value || this.layoutContext.activeCompany().name || 'MNK'),
  );

  protected readonly activePlan = computed(
    () => this.authService.company()?.plan ?? this.layoutContext.activeCompany().plan,
  );
  protected readonly activeMaxEmployees = computed(
    () =>
      this.authService.company()?.max_employees ??
      this.layoutContext.activeCompany().max_employees,
  );

  protected readonly profileForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    industry: ['', [Validators.required]],
    address: [''],
    logo_url: [''],
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadSettings();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [
        { label: 'Admin', route: '/admin/dashboard' },
        { label: 'Pengaturan Perusahaan & Departemen' },
      ],
      'Pengaturan',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadSettings();
  }

  protected async loadSettings(isRetry = false): Promise<void> {
    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const profile =
        getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
      this.reloadTracker.markLoaded(profile?.id ?? null);
      const company = this.authService.company();
      const companyId = profile?.company_id ?? company?.id;
      if (!companyId) {
        this.viewState.set('error');
        return;
      }

      const depts = await this.adminData.getDepartments(companyId);
      this.departments.set(depts);

      const resolved = this.authService.company() ?? company;
      if (!resolved) {
        this.viewState.set('empty');
        return;
      }

      this.profileForm.reset({
        name: resolved.name,
        industry: resolved.industry ?? '',
        address: resolved.address ?? '',
        logo_url: resolved.logo_url ?? '',
      });
      this.viewState.set('ready');
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca data pengaturan.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      this.toastService.warning('Lengkapi nama perusahaan dan bidang usaha.');
      return;
    }

    this.savingProfile.set(true);
    try {
      const val = this.profileForm.getRawValue();
      await this.adminData.updateCompanyProfile({
        name: val.name,
        industry: val.industry,
        address: val.address.trim() || null,
        logo_url: val.logo_url.trim() || null,
      });

      await this.authService.refreshCompanyStatus();
      const current = this.authService.company();
      if (current) {
        const merged = {
          ...current,
          name: val.name.trim(),
          industry: val.industry.trim(),
          address: val.address.trim() || null,
          logo_url: val.logo_url.trim() || null,
        };
        this.authService.company.set(merged);
        this.layoutContext.activeCompany.set(merged);
      }

      this.toastService.success('Profil perusahaan berhasil diperbarui via RPC.');
    } catch (err) {
      this.toastService.error(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected async addDepartment(): Promise<void> {
    const companyId = this.authService.profile()?.company_id;
    const deptName = this.newDeptName().trim();
    if (!companyId || !deptName) return;

    this.addingDept.set(true);
    try {
      const created = await this.adminData.createDepartment(companyId, deptName);
      this.departments.update((list) => [...list, created].sort((a, b) => a.name.localeCompare(b.name)));
      this.newDeptName.set('');
      this.toastService.success(`Departemen "${created.name}" berhasil ditambahkan.`);
    } catch (err) {
      this.toastService.error(err instanceof Error ? err.message : 'Gagal menambah departemen.');
    } finally {
      this.addingDept.set(false);
    }
  }

  protected async removeDepartment(dept: Department): Promise<void> {
    try {
      await this.adminData.deleteDepartment(dept.id);
      this.departments.update((list) => list.filter((d) => d.id !== dept.id));
      this.toastService.success(`Departemen "${dept.name}" dihapus.`);
    } catch (err) {
      this.toastService.error(
        err instanceof Error ? err.message : 'Departemen masih digunakan oleh karyawan.',
      );
    }
  }
}
