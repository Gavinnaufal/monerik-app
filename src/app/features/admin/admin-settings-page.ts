import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Department } from '../../core/models/database.types';
import { AuthService } from '../../core/services/auth.service';
import { CompanyAdminDataService } from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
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
      <div>
        <h1 class="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
          Pengaturan Perusahaan &amp; Departemen
        </h1>
        <p class="mt-1 text-sm text-zinc-600">
          Perbarui identitas resmi perusahaan untuk kop slip gaji serta struktur departemen aktif.
        </p>
      </div>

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
          <!-- Card 1: Profil Perusahaan -->
          <section class="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 class="text-lg font-semibold text-zinc-950">Profil Perusahaan</h2>
            <p class="mt-1 text-xs text-zinc-500">
              Informasi ini tampil pada kop resmi Slip Gaji Digital karyawan.
            </p>

            <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="mt-5 space-y-4" novalidate>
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
                  Alamat Perusahaan
                </label>
                <input
                  id="set-address"
                  type="text"
                  formControlName="address"
                  placeholder="Jl. Jend. Sudirman Kav. 45, Jakarta Selatan 12930"
                  class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                />
              </div>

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

              <div class="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                <div>
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    Paket Aktif
                  </p>
                  <p class="mt-1 font-semibold uppercase text-zinc-950">{{ activePlan() }}</p>
                </div>
                <div>
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    Kuota Maks. Karyawan
                  </p>
                  <p class="mt-1 font-mono tabular-nums font-semibold text-zinc-950">
                    {{ activePlan() === 'starter' ? activeMaxEmployees() + ' orang' : 'Tanpa Batas' }}
                  </p>
                </div>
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

          <!-- Card 2: Daftar Departemen -->
          <section class="rounded-xl border border-zinc-200 bg-white p-6">
            <h2 class="text-lg font-semibold text-zinc-950">Daftar Departemen</h2>
            <p class="mt-1 text-xs text-zinc-500">
              Departemen digunakan untuk pengelompokan karyawan dan analitik beban gaji.
            </p>

            <div class="mt-5 flex gap-2">
              <input
                type="text"
                [(ngModel)]="newDeptName"
                placeholder="Contoh: Engineering, Finance..."
                aria-label="Nama departemen baru"
                class="h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="button"
                mnkBtn="primary"
                size="md"
                [disabled]="addingDept() || !newDeptName.trim()"
                (click)="addDepartment()"
              >
                <mnk-icon name="plus" size="sm" />
                <span>{{ addingDept() ? 'Menambah...' : 'Tambah' }}</span>
              </button>
            </div>

            <div class="mt-4 divide-y divide-zinc-200 rounded-lg border border-zinc-200">
              @for (dept of departments(); track dept.id) {
                <div class="flex items-center justify-between gap-3 px-4 py-3">
                  <span class="text-sm font-medium text-zinc-950">{{ dept.name }}</span>
                  <button
                    type="button"
                    mnkBtn="destructiveSoft"
                    size="sm"
                    (click)="removeDepartment(dept)"
                  >
                    <mnk-icon name="trash" size="xs" />
                    <span>Hapus</span>
                  </button>
                </div>
              } @empty {
                <p class="p-4 text-center text-xs text-zinc-500">
                  Belum ada departemen dibuat. Tambahkan departemen pertama di atas.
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
  protected newDeptName = '';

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

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [
        { label: 'Admin', route: '/admin/dashboard' },
        { label: 'Pengaturan Perusahaan & Departemen' },
      ],
      'Pengaturan',
      null,
    );
    void this.loadSettings();
  }

  protected async loadSettings(isRetry = false): Promise<void> {
    const company = this.authService.company();
    const companyId = this.authService.profile()?.company_id ?? company?.id;
    if (!companyId) {
      this.viewState.set('error');
      return;
    }

    if (isRetry) {
      this.retrying.set(true);
    } else {
      this.viewState.set('loading');
    }

    try {
      const [depts, refreshedCompany] = await Promise.all([
        this.adminData.getDepartments(companyId),
        this.authService.refreshCompanyStatus(),
      ]);
      this.departments.set(depts);

      const resolved = refreshedCompany ?? company;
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
    if (!companyId || !this.newDeptName.trim()) return;

    this.addingDept.set(true);
    try {
      const created = await this.adminData.createDepartment(companyId, this.newDeptName);
      this.departments.update((list) => [...list, created].sort((a, b) => a.name.localeCompare(b.name)));
      this.newDeptName = '';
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
