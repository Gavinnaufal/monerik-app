import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Department, EmployeeStatus, EmploymentType } from '../../core/models/database.types';
import {
  AuthService,
  createProfileReloadTracker,
  getMatchedProfileSnapshot,
  resolveAuthProfileForPage,
} from '../../core/services/auth.service';
import {
  CompanyAdminDataService,
  EmployeeWithDepartment,
} from '../../core/services/company-admin-data.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { formatDateId, formatRupiah, maskBankAccount } from '../../core/utils/formatters';
import { AlertBannerComponent } from '../../shared/ui/alert-banner/alert-banner';
import { ButtonDirective } from '../../shared/ui/button/button';
import { ConfirmDialogComponent } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { DrawerComponent } from '../../shared/ui/drawer/drawer';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { PaginationComponent } from '../../shared/ui/pagination/pagination';
import { RupiahInputDirective } from '../../shared/ui/rupiah-input/rupiah-input.directive';
import { ScreenDataState, StateContainerComponent } from '../../shared/ui/state-container/state-container';
import { StatusChipComponent } from '../../shared/ui/status-chip/status-chip';
import { ToastService } from '../../shared/ui/toast/toast.service';

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  permanent: 'Karyawan Tetap',
  contract: 'Kontrak',
  intern: 'Magang / Intern',
};

/**
 * AdminEmployeesPageComponent (/admin/employees) — FigCraft `Admin/Employees/List` (8428)
 * + `Admin/Employees/EmptyAndDrawer` (8783).
 * Synced with `0002_additive.sql` (`employment_type`, `fixed_allowance`, `fixed_deduction`)
 * and Edge Function `create-employee-account` for employee login provisioning.
 */
@Component({
  selector: 'mnk-admin-employees-page',
  imports: [
    ReactiveFormsModule,
    AlertBannerComponent,
    ButtonDirective,
    IconComponent,
    StateContainerComponent,
    StatusChipComponent,
    DrawerComponent,
    ConfirmDialogComponent,
    ModalComponent,
    PaginationComponent,
    RupiahInputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <!-- Page Header -->
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 class="text-xl font-medium tracking-[-0.01em] text-zinc-950 sm:text-2xl">
          Daftar Karyawan ({{ activeCount() }} Aktif)
        </h1>

        <button type="button" mnkBtn="primary" size="md" (click)="openCreateDrawer()">
          <mnk-icon name="plus" size="sm" />
          <span>Tambah Karyawan</span>
        </button>
      </div>

      <!-- One-time Credential Banner after Edge Function success -->
      @if (createdCredentials(); as creds) {
        <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p class="text-sm font-medium text-emerald-700">
                Akun Portal Karyawan Berhasil Dibuat ({{ creds.fullName }})
              </p>
              <p class="mt-1 text-xs text-emerald-700">
                Email: <span class="font-mono">{{ creds.email }}</span> &bull;
                Password: <span class="font-mono">{{ creds.password }}</span>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button
                type="button"
                mnkBtn="secondary"
                size="sm"
                (click)="copyCredentials(creds.email, creds.password)"
              >
                <mnk-icon name="copy" size="xs" />
                <span>Salin Kredensial</span>
              </button>
              <button
                type="button"
                mnkBtn="ghost"
                size="sm"
                (click)="createdCredentials.set(null)"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Search & Filter Toolbar (FigCraft 8428: inline standalone inputs) -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="relative flex-1 sm:max-w-xs">
          <mnk-icon
            name="search"
            size="sm"
            class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="search"
            [value]="searchQuery()"
            (input)="onSearchChange($event)"
            placeholder="Cari nama karyawan, ID, atau divisi..."
            aria-label="Cari karyawan"
            class="h-10 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-950 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div class="flex flex-wrap gap-2">
          <select
            [value]="selectedDepartment()"
            (change)="onDepartmentFilterChange($event)"
            aria-label="Filter departemen"
            class="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            <option value="all">Divisi: Semua</option>
            @for (dept of departments(); track dept.id) {
              <option [value]="dept.id">{{ dept.name }}</option>
            }
          </select>

          <select
            [value]="selectedStatus()"
            (change)="onStatusFilterChange($event)"
            aria-label="Filter status aktif"
            class="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          >
            <option value="active">Status: Aktif</option>
            <option value="all">Status: Semua</option>
            <option value="inactive">Status: Nonaktif</option>
          </select>
        </div>
      </div>

      @if (hiddenSavedNotice(); as hiddenName) {
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">
          <span>
            Data <strong class="font-medium">{{ hiddenName }}</strong> tersimpan, tetapi tersembunyi oleh filter aktif.
          </span>
          <button
            type="button"
            mnkBtn="secondary"
            size="sm"
            (click)="resetFilters()"
          >
            Reset filter
          </button>
        </div>
      }

      <mnk-state-container
        [state]="viewState()"
        skeletonVariant="table"
        [skeletonCount]="5"
        emptyTitle="Belum Ada Karyawan Terdaftar"
        emptyDescription="Tambahkan data karyawan pertama untuk mulai menjalankan penggajian dan portal karyawan."
        emptyCtaLabel="Tambah Karyawan Pertama"
        emptyIllustration="assets/illustrations/illust-empty-employees.svg"
        [errorMessage]="errorMessage()"
        [retrying]="retrying()"
        (emptyAction)="openCreateDrawer()"
        (retry)="loadEmployees(true)"
      >
        <div class="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-zinc-200 text-left text-sm">
              <thead class="bg-zinc-50 text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                <tr>
                  <th scope="col" class="px-4 py-3 sm:px-6">Karyawan</th>
                  <th scope="col" class="px-4 py-3">Departemen</th>
                  <th scope="col" class="px-4 py-3">Rekening Bank</th>
                  <th scope="col" class="px-4 py-3 text-right">Gaji Pokok</th>
                  <th scope="col" class="px-4 py-3">Tunjangan &amp; Potongan</th>
                  <th scope="col" class="px-4 py-3">Akun Portal</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3 text-right sm:px-6">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-200 bg-white">
                @for (emp of pagedEmployees(); track emp.id) {
                  <tr class="transition-colors hover:bg-zinc-50">
                    <td class="px-4 py-4 sm:px-6">
                      <p class="font-medium text-zinc-950">{{ emp.full_name }}</p>
                      <p class="mt-0.5 text-xs text-zinc-500">
                        {{ emp.job_title }} &bull;
                        <span class="font-mono">{{ emp.employee_code }}</span>
                      </p>
                    </td>
                    <td class="px-4 py-4 text-zinc-700">
                      <p class="text-sm font-medium text-zinc-950">{{ emp.departments?.name ?? '—' }}</p>
                      <p class="mt-0.5 text-xs text-zinc-500">
                        {{ employmentTypeLabel(emp.employment_type) }}
                      </p>
                    </td>
                    <td class="px-4 py-4">
                      <p class="text-xs font-medium text-zinc-950">
                        {{ emp.bank_name }}
                        <span class="ml-1 font-mono font-normal tabular-nums text-zinc-700">
                          {{ isBankUnmasked(emp.id) ? emp.bank_account_number : maskBank(emp.bank_account_number) }}
                        </span>
                      </p>
                      <button
                        type="button"
                        (click)="toggleBankReveal(emp.id)"
                        class="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                      >
                        <mnk-icon [name]="isBankUnmasked(emp.id) ? 'eye-slash' : 'eye'" size="xs" />
                        <span>{{ isBankUnmasked(emp.id) ? 'Sembunyikan' : 'Tampilkan' }}</span>
                      </button>
                    </td>
                    <td class="fintech-number px-4 py-4 text-right font-medium text-zinc-950">
                      {{ formatRupiah(emp.base_salary) }}
                    </td>
                    <td class="px-4 py-4 text-xs">
                      <div class="flex items-center justify-between gap-3">
                        <span class="text-zinc-500">Tunjangan</span>
                        <span class="fintech-number font-medium text-emerald-700">
                          +{{ formatRupiah(emp.fixed_allowance) }}
                        </span>
                      </div>
                      <div class="mt-1 flex items-center justify-between gap-3">
                        <span class="text-zinc-500">Potongan</span>
                        <span class="fintech-number font-medium text-red-700">
                          -{{ formatRupiah(emp.fixed_deduction) }}
                        </span>
                      </div>
                    </td>
                    <td class="px-4 py-4">
                      @if (emp.profile_id) {
                        <span class="text-xs font-medium text-emerald-700">
                          Terhubung
                        </span>
                      } @else {
                        <div class="flex flex-col items-start gap-1">
                          <span class="text-xs font-medium text-amber-700">
                            Belum punya akun
                          </span>
                          <button
                            type="button"
                            (click)="openProvisionModal(emp)"
                            class="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Buat akun login
                          </button>
                        </div>
                      }
                    </td>
                    <td class="px-4 py-4">
                      <mnk-status-chip [status]="emp.status" />
                    </td>
                    <td class="px-4 py-4 text-right sm:px-6">
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          mnkBtn="ghost"
                          size="sm"
                          (click)="openEditDrawer(emp)"
                        >
                          <mnk-icon name="pencil" size="xs" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          mnkBtn="ghost"
                          size="sm"
                          (click)="promptDelete(emp)"
                          class="text-red-700 hover:bg-red-50 hover:text-red-700"
                        >
                          <mnk-icon name="trash" size="xs" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8" class="px-6 py-10 text-center text-sm text-zinc-600">
                      Tidak ada karyawan yang cocok dengan kata kunci atau filter saat ini.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <mnk-pagination
            [totalItems]="filteredEmployees().length"
            [pageSize]="pageSize"
            [currentPage]="currentPage()"
            itemLabel="karyawan"
            (pageChange)="currentPage.set($event)"
          />
        </div>
      </mnk-state-container>
    </div>

    <!-- Side Sheet Drawer: Add / Edit Karyawan (FigCraft 8783) -->
    <mnk-drawer
      [open]="drawerOpen()"
      [title]="editingEmployee() ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'"
      (closed)="closeDrawer()"
    >
      <form [formGroup]="employeeForm" (ngSubmit)="saveEmployee()" class="space-y-4" novalidate>
        @if (drawerError()) {
          <mnk-alert-banner tone="danger" [message]="drawerError()!" />
        }

        <div>
          <label for="emp-name" class="block text-[13px] font-medium text-zinc-950">
            Nama Lengkap <span class="text-red-600">*</span>
          </label>
          <input
            id="emp-name"
            type="text"
            formControlName="full_name"
            placeholder="Budi Santoso"
            class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="emp-code" class="block text-[13px] font-medium text-zinc-950">
              NIP / Kode Karyawan <span class="text-red-600">*</span>
            </label>
            <input
              id="emp-code"
              type="text"
              formControlName="employee_code"
              placeholder="EMP-0014"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label for="emp-dept" class="block text-[13px] font-medium text-zinc-950">
              Departemen
            </label>
            <select
              id="emp-dept"
              formControlName="department_id"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Tanpa Departemen</option>
              @for (dept of departments(); track dept.id) {
                <option [value]="dept.id">{{ dept.name }}</option>
              }
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="emp-title" class="block text-[13px] font-medium text-zinc-950">
              Jabatan <span class="text-red-600">*</span>
            </label>
            <input
              id="emp-title"
              type="text"
              formControlName="job_title"
              placeholder="Senior Engineer"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label for="emp-type" class="block text-[13px] font-medium text-zinc-950">
              Status Kerja <span class="text-red-600">*</span>
            </label>
            <select
              id="emp-type"
              formControlName="employment_type"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            >
              <option value="permanent">Karyawan Tetap</option>
              <option value="contract">Kontrak</option>
              <option value="intern">Magang / Intern</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="emp-joined" class="block text-[13px] font-medium text-zinc-950">
              Tanggal Bergabung
            </label>
            <input
              id="emp-joined"
              type="date"
              formControlName="joined_at"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label for="emp-status" class="block text-[13px] font-medium text-zinc-950">
              Status Kepegawaian <span class="text-red-600">*</span>
            </label>
            <select
              id="emp-status"
              formControlName="status"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            >
              <option value="active">Aktif (Ikut Payroll)</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="emp-bank" class="block text-[13px] font-medium text-zinc-950">
              Nama Bank <span class="text-red-600">*</span>
            </label>
            <input
              id="emp-bank"
              type="text"
              formControlName="bank_name"
              placeholder="BCA"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label for="emp-rekening" class="block text-[13px] font-medium text-zinc-950">
              Nomor Rekening <span class="text-red-600">*</span>
            </label>
            <input
              id="emp-rekening"
              type="text"
              formControlName="bank_account_number"
              placeholder="8290441209"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono tabular-nums text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label for="emp-holder" class="block text-[13px] font-medium text-zinc-950">
            Nama Pemilik Rekening <span class="text-red-600">*</span>
          </label>
          <input
            id="emp-holder"
            type="text"
            formControlName="bank_account_holder"
            placeholder="Budi Santoso"
            class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label for="emp-base" class="block text-[13px] font-medium text-zinc-950">
              Gaji Pokok (Rp) <span class="text-red-600">*</span>
            </label>
            <input
              id="emp-base"
              type="text"
              inputmode="numeric"
              mnkRupiahInput
              placeholder="Rp 0"
              formControlName="base_salary"
              [attr.aria-invalid]="isEmployeeFieldInvalid('base_salary')"
              [class]="
                isEmployeeFieldInvalid('base_salary')
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-zinc-200 focus:border-emerald-600'
              "
              class="fintech-number mt-1.5 block h-10 w-full rounded-lg border bg-white px-3 text-right text-sm text-zinc-950 focus:outline-none"
            />
            @if (isEmployeeFieldInvalid('base_salary')) {
              <p role="alert" class="mt-1 text-xs text-red-700">
                Gaji pokok wajib lebih dari Rp 0.
              </p>
            }
          </div>

          <div>
            <label for="emp-allowance" class="block text-[13px] font-medium text-zinc-950">
              Tunjangan Tetap
            </label>
            <input
              id="emp-allowance"
              type="text"
              inputmode="numeric"
              mnkRupiahInput
              placeholder="Rp 0"
              formControlName="fixed_allowance"
              class="fintech-number mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-right text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label for="emp-deduction" class="block text-[13px] font-medium text-zinc-950">
              Potongan Tetap
            </label>
            <input
              id="emp-deduction"
              type="text"
              inputmode="numeric"
              mnkRupiahInput
              placeholder="Rp 0"
              formControlName="fixed_deduction"
              class="fintech-number mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-right text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <!-- Optional Login Account Provisioning when employee lacks profile_id -->
        @if (!editingEmployee() || !editingEmployee()!.profile_id) {
          <div class="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.06em] text-zinc-700">
              Akun Login Portal Karyawan (Opsional)
            </p>
            <div>
              <label for="emp-login-email" class="block text-[13px] font-medium text-zinc-950">
                Email Karyawan
              </label>
              <input
                id="emp-login-email"
                type="email"
                formControlName="account_email"
                placeholder="budi@perusahaan.co.id"
                class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <div class="flex items-center justify-between gap-2">
                <label for="emp-temp-pass" class="block text-[13px] font-medium text-zinc-950">
                  Password Sementara (min. 8 karakter)
                </label>
                <button
                  type="button"
                  (click)="generateTempPassword(employeeForm.controls.temp_password)"
                  class="text-xs font-medium text-emerald-700 hover:underline"
                >
                  Buat otomatis
                </button>
              </div>
              <div class="mt-1.5 flex gap-2">
                <input
                  id="emp-temp-pass"
                  type="text"
                  formControlName="temp_password"
                  placeholder="Minimal 8 karakter"
                  class="block h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
                />
                @if (employeeForm.controls.temp_password.value) {
                  <button
                    type="button"
                    mnkBtn="secondary"
                    size="md"
                    (click)="copyText(employeeForm.controls.temp_password.value, 'Password sementara disalin.')"
                  >
                    <mnk-icon name="copy" size="xs" />
                    <span>Salin</span>
                  </button>
                }
              </div>
            </div>
          </div>
        }

        <div class="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4">
          <button type="button" mnkBtn="secondary" size="md" (click)="closeDrawer()">
            Batal
          </button>
          <button type="submit" mnkBtn="primary" size="md" [disabled]="saving()">
            @if (saving()) {
              <mnk-icon name="spinner" size="sm" [spin]="true" />
              <span>Menyimpan...</span>
            } @else {
              <span>Simpan Karyawan</span>
            }
          </button>
        </div>
      </form>
    </mnk-drawer>

    <!-- Provision Login Account Modal for existing employees with profile_id === null -->
    @if (provisionTarget(); as target) {
      <mnk-modal
        [open]="true"
        [title]="'Buat Akun Login — ' + target.full_name"
        (closed)="provisionTarget.set(null)"
      >
        <form [formGroup]="provisionForm" (ngSubmit)="submitProvisionAccount()" class="space-y-4" novalidate>
          <div>
            <label for="prov-email" class="block text-[13px] font-medium text-zinc-950">
              Email Karyawan <span class="text-red-600">*</span>
            </label>
            <input
              id="prov-email"
              type="email"
              formControlName="email"
              placeholder="budi@perusahaan.co.id"
              class="mt-1.5 block h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <div class="flex items-center justify-between gap-2">
              <label for="prov-pass" class="block text-[13px] font-medium text-zinc-950">
                Password Sementara <span class="text-red-600">*</span>
              </label>
              <button
                type="button"
                (click)="generateTempPassword(provisionForm.controls.password)"
                class="text-xs font-medium text-emerald-700 hover:underline"
              >
                Buat otomatis
              </button>
            </div>
            <div class="mt-1.5 flex gap-2">
              <input
                id="prov-pass"
                type="text"
                formControlName="password"
                placeholder="Minimal 8 karakter"
                class="block h-10 flex-1 rounded-lg border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-950 focus:border-emerald-600 focus:outline-none"
              />
              @if (provisionForm.controls.password.value) {
                <button
                  type="button"
                  mnkBtn="secondary"
                  size="md"
                  (click)="copyText(provisionForm.controls.password.value, 'Password sementara disalin.')"
                >
                  <mnk-icon name="copy" size="xs" />
                  <span>Salin</span>
                </button>
              }
            </div>
          </div>

          <div class="flex justify-end gap-2 border-t border-zinc-200 pt-4">
            <button type="button" mnkBtn="secondary" size="md" (click)="provisionTarget.set(null)">
              Batal
            </button>
            <button type="submit" mnkBtn="primary" size="md" [disabled]="provisioning()">
              @if (provisioning()) {
                <mnk-icon name="spinner" size="sm" [spin]="true" />
                <span>Membuat Akun...</span>
              } @else {
                <span>Buat Akun Login</span>
              }
            </button>
          </div>
        </form>
      </mnk-modal>
    }

    <!-- Confirm Delete Employee Modal (FigCraft 8783) -->
    <mnk-confirm-dialog
      [open]="deleteTarget() !== null"
      [title]="'Hapus Data Karyawan (' + (deleteTarget()?.full_name ?? '') + ')?'"
      description="Data karyawan yang sudah memiliki riwayat slip gaji tidak dapat dihapus demi menjaga integritas arsip penggajian."
      confirmLabel="Hapus Karyawan"
      tone="destructive"
      [busy]="deleting()"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    />
  `,
})
export class AdminEmployeesPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly layoutContext = inject(LayoutContextService);
  private readonly adminData = inject(CompanyAdminDataService);
  private readonly toastService = inject(ToastService);

  protected readonly pageSize = 10;
  protected readonly viewState = signal<ScreenDataState>('loading');
  protected readonly retrying = signal(false);
  protected readonly errorMessage = signal('Gagal memuat daftar karyawan.');
  protected readonly drawerError = signal<string | null>(null);

  protected readonly employees = signal<EmployeeWithDepartment[]>([]);
  protected readonly departments = signal<Department[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly selectedDepartment = signal('all');
  protected readonly selectedStatus = signal<'active' | 'all' | 'inactive'>('active');
  protected readonly currentPage = signal(1);

  protected readonly drawerOpen = signal(false);
  protected readonly editingEmployee = signal<EmployeeWithDepartment | null>(null);
  protected readonly saving = signal(false);
  protected readonly deleteTarget = signal<EmployeeWithDepartment | null>(null);
  protected readonly deleting = signal(false);

  protected readonly provisionTarget = signal<EmployeeWithDepartment | null>(null);
  protected readonly provisioning = signal(false);
  protected readonly hiddenSavedNotice = signal<string | null>(null);
  protected readonly unmaskedBankIds = signal<ReadonlySet<string>>(new Set());
  protected readonly createdCredentials = signal<{
    fullName: string;
    email: string;
    password: string;
  } | null>(null);

  protected isBankUnmasked(employeeId: string): boolean {
    return this.unmaskedBankIds().has(employeeId);
  }

  protected toggleBankReveal(employeeId: string): void {
    this.unmaskedBankIds.update((set) => {
      const next = new Set(set);
      if (next.has(employeeId)) {
        next.delete(employeeId);
      } else {
        next.add(employeeId);
      }
      return next;
    });
  }

  protected readonly formatRupiah = formatRupiah;
  protected readonly formatDate = formatDateId;
  protected readonly maskBank = maskBankAccount;

  protected readonly employeeForm = this.fb.nonNullable.group({
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    employee_code: ['', [Validators.required]],
    department_id: [''],
    job_title: ['', [Validators.required]],
    employment_type: ['permanent' as EmploymentType, [Validators.required]],
    joined_at: ['2026-11-01'],
    bank_name: ['BCA', [Validators.required]],
    bank_account_number: ['', [Validators.required]],
    bank_account_holder: ['', [Validators.required]],
    base_salary: [0, [Validators.required, Validators.min(1)]],
    fixed_allowance: [0, [Validators.required, Validators.min(0)]],
    fixed_deduction: [0, [Validators.required, Validators.min(0)]],
    status: ['active' as EmployeeStatus, [Validators.required]],
    account_email: [''],
    temp_password: [''],
  });

  protected readonly provisionForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected readonly activeCount = computed(
    () => this.employees().filter((e) => e.status === 'active').length,
  );

  protected readonly filteredEmployees = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const dept = this.selectedDepartment();
    const status = this.selectedStatus();

    return this.employees().filter((emp) => {
      if (status !== 'all' && emp.status !== status) return false;
      if (dept !== 'all' && emp.department_id !== dept) return false;
      if (q) {
        const hay = `${emp.full_name} ${emp.employee_code} ${emp.job_title} ${emp.bank_account_holder} ${emp.departments?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly pagedEmployees = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredEmployees().slice(start, start + this.pageSize);
  });

  private readonly reloadTracker = createProfileReloadTracker(this.authService, () => {
    void this.loadEmployees();
  });

  ngOnInit(): void {
    this.layoutContext.setPageMeta(
      [{ label: 'Admin', route: '/admin/dashboard' }, { label: 'Karyawan' }],
      'Karyawan',
      null,
    );
    this.reloadTracker.markInit(this.authService.profile()?.id ?? null);
    void this.loadEmployees();
  }

  protected isEmployeeFieldInvalid(field: keyof typeof this.employeeForm.controls): boolean {
    const control = this.employeeForm.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  protected employmentTypeLabel(type: EmploymentType | null | undefined): string {
    return EMPLOYMENT_TYPE_LABELS[type ?? 'permanent'] ?? 'Karyawan Tetap';
  }

  protected async loadEmployees(isRetry = false): Promise<void> {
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
        this.errorMessage.set('Profil akun tidak terhubung dengan perusahaan.');
        return;
      }

      const [employees, departments] = await Promise.all([
        this.adminData.getEmployees(companyId),
        this.adminData.getDepartments(companyId),
      ]);
      this.employees.set(employees);
      this.departments.set(departments);
      this.layoutContext.activeEmployeeCount.set(
        employees.filter((e) => e.status === 'active').length,
      );
      this.viewState.set(employees.length === 0 ? 'empty' : 'ready');

      if (isRetry) {
        this.toastService.success('Daftar karyawan berhasil dimuat ulang.');
      }
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Gagal membaca tabel employees.');
      this.viewState.set('error');
    } finally {
      this.retrying.set(false);
    }
  }

  protected onSearchChange(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected onDepartmentFilterChange(event: Event): void {
    this.selectedDepartment.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(1);
  }

  protected onStatusFilterChange(event: Event): void {
    this.selectedStatus.set((event.target as HTMLSelectElement).value as 'active' | 'all' | 'inactive');
    this.currentPage.set(1);
    this.hiddenSavedNotice.set(null);
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedDepartment.set('all');
    this.selectedStatus.set('all');
    this.currentPage.set(1);
    this.hiddenSavedNotice.set(null);
  }

  protected openCreateDrawer(): void {
    this.editingEmployee.set(null);
    this.drawerError.set(null);
    this.employeeForm.reset({
      full_name: '',
      employee_code: `EMP-${String(this.employees().length + 1).padStart(4, '0')}`,
      department_id: this.departments()[0]?.id ?? '',
      job_title: '',
      employment_type: 'permanent',
      joined_at: new Date().toISOString().slice(0, 10),
      bank_name: 'BCA',
      bank_account_number: '',
      bank_account_holder: '',
      base_salary: 0,
      fixed_allowance: 0,
      fixed_deduction: 0,
      status: 'active',
      account_email: '',
      temp_password: '',
    });
    this.drawerOpen.set(true);
  }

  protected openEditDrawer(emp: EmployeeWithDepartment): void {
    this.editingEmployee.set(emp);
    this.drawerError.set(null);
    this.employeeForm.reset({
      full_name: emp.full_name,
      employee_code: emp.employee_code,
      department_id: emp.department_id ?? '',
      job_title: emp.job_title,
      employment_type: emp.employment_type ?? 'permanent',
      joined_at: (emp.joined_at ?? emp.created_at).slice(0, 10),
      bank_name: emp.bank_name,
      bank_account_number: emp.bank_account_number,
      bank_account_holder: emp.bank_account_holder || emp.full_name,
      base_salary: emp.base_salary,
      fixed_allowance: emp.fixed_allowance ?? 0,
      fixed_deduction: emp.fixed_deduction ?? 0,
      status: emp.status,
      account_email: '',
      temp_password: '',
    });
    this.drawerOpen.set(true);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingEmployee.set(null);
    this.drawerError.set(null);
    this.employeeForm.reset({
      full_name: '',
      employee_code: '',
      department_id: '',
      job_title: '',
      employment_type: 'permanent',
      joined_at: '2026-11-01',
      bank_name: 'BCA',
      bank_account_number: '',
      bank_account_holder: '',
      base_salary: 0,
      fixed_allowance: 0,
      fixed_deduction: 0,
      status: 'active',
      account_email: '',
      temp_password: '',
    });
  }

  protected generateTempPassword(control: { setValue(v: string): void }): void {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let pass = 'Mnk!';
    for (let i = 0; i < 8; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    control.setValue(pass);
  }

  protected async copyText(text: string, successMsg: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
    this.toastService.success(successMsg);
  }

  protected async copyCredentials(email: string, password: string): Promise<void> {
    await this.copyText(
      `Email: ${email}\nPassword Sementara: ${password}`,
      'Kredensial login karyawan disalin ke clipboard.',
    );
  }

  protected async saveEmployee(): Promise<void> {
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      this.toastService.warning('Lengkapi seluruh data wajib karyawan.');
      return;
    }

    const val = this.employeeForm.getRawValue();
    const canProvision = !this.editingEmployee() || !this.editingEmployee()!.profile_id;
    const wantsAccount =
      canProvision && (val.account_email.trim().length > 0 || val.temp_password.length > 0);

    if (wantsAccount) {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.account_email.trim());
      if (!emailOk || val.temp_password.length < 8) {
        this.drawerError.set(
          'Untuk membuat akun login, isi Email Karyawan yang valid dan Password Sementara minimal 8 karakter.',
        );
        return;
      }
    }

    const profile =
      getMatchedProfileSnapshot(this.authService) ?? (await resolveAuthProfileForPage(this.authService));
    const companyId = profile?.company_id;
    if (!companyId) {
      const sessionErr = 'Sesi perusahaan belum tersedia. Memuat ulang sesi...';
      this.drawerError.set(sessionErr);
      this.toastService.error(sessionErr);
      void this.loadEmployees();
      return;
    }

    this.saving.set(true);
    this.drawerError.set(null);

    let saved: EmployeeWithDepartment;
    try {
      saved = await this.adminData.upsertEmployee({
        id: this.editingEmployee()?.id,
        company_id: companyId,
        department_id: val.department_id || null,
        employee_code: val.employee_code,
        full_name: val.full_name,
        job_title: val.job_title,
        employment_type: val.employment_type,
        base_salary: Number(val.base_salary),
        fixed_allowance: Number(val.fixed_allowance) || 0,
        fixed_deduction: Number(val.fixed_deduction) || 0,
        bank_name: val.bank_name,
        bank_account_number: val.bank_account_number,
        bank_account_holder: val.bank_account_holder || val.full_name,
        status: val.status,
        joined_at: val.joined_at || null,
      });
    } catch (err) {
      const msg = this.translateQuotaOrRlsError(err);
      this.drawerError.set(msg);
      this.toastService.error(msg);
      await this.tryRefreshEmployeesFromServer(companyId);
      this.saving.set(false);
      return;
    }

    let accountNoticeHandled = false;
    if (wantsAccount) {
      try {
        const res = await this.adminData.createEmployeeAccount({
          employee_id: saved.id,
          email: val.account_email.trim(),
          password: val.temp_password,
        });
        this.createdCredentials.set({
          fullName: saved.full_name,
          email: res.email,
          password: val.temp_password,
        });
        this.toastService.success(
          `Karyawan ${saved.full_name} & akun login berhasil dibuat.`,
        );
        accountNoticeHandled = true;
      } catch (err) {
        if (this.isAlreadyLinkedAccountError(err)) {
          this.toastService.info(
            `Data ${saved.full_name} tersimpan dan akun login sudah tertaut di server.`,
          );
          accountNoticeHandled = true;
        } else {
          const msg =
            err instanceof Error ? err.message : 'Gagal membuat akun login karyawan.';
          this.toastService.warning(
            `Data ${saved.full_name} tersimpan, namun akun login belum terbuat: ${msg}`,
          );
          accountNoticeHandled = true;
        }
      }
    }

    await this.tryRefreshEmployeesFromServer(companyId, saved);

    const visibleIdx = this.filteredEmployees().findIndex((item) => item.id === saved.id);
    if (visibleIdx === -1) {
      this.hiddenSavedNotice.set(saved.full_name);
      this.toastService.info('Tersimpan, tetapi tersembunyi oleh filter');
    } else {
      this.hiddenSavedNotice.set(null);
      this.currentPage.set(Math.floor(visibleIdx / this.pageSize) + 1);
      if (!accountNoticeHandled) {
        this.toastService.success(`Data karyawan ${saved.full_name} berhasil disimpan.`);
      }
    }

    this.saving.set(false);
    this.closeDrawer();
  }

  protected openProvisionModal(emp: EmployeeWithDepartment): void {
    this.provisionTarget.set(emp);
    this.provisionForm.reset({
      email: '',
      password: '',
    });
    this.generateTempPassword(this.provisionForm.controls.password);
  }

  protected async submitProvisionAccount(): Promise<void> {
    const target = this.provisionTarget();
    if (!target || this.provisionForm.invalid) {
      this.provisionForm.markAllAsTouched();
      this.toastService.warning('Lengkapi email valid dan password minimal 8 karakter.');
      return;
    }

    const companyId =
      target.company_id ||
      getMatchedProfileSnapshot(this.authService)?.company_id ||
      this.authService.profile()?.company_id;
    if (!companyId) {
      this.toastService.error('Sesi perusahaan belum tersedia. Memuat ulang sesi...');
      void this.loadEmployees();
      return;
    }

    const { email, password } = this.provisionForm.getRawValue();
    this.provisioning.set(true);

    try {
      const res = await this.adminData.createEmployeeAccount({
        employee_id: target.id,
        email: email.trim(),
        password,
      });

      this.createdCredentials.set({
        fullName: target.full_name,
        email: res.email,
        password,
      });
      this.provisionTarget.set(null);
      await this.tryRefreshEmployeesFromServer(companyId, {
        ...target,
        profile_id: res.profile_id,
      });
      this.toastService.success(`Akun login untuk ${target.full_name} berhasil dibuat.`);
    } catch (err) {
      await this.tryRefreshEmployeesFromServer(companyId);
      if (this.isAlreadyLinkedAccountError(err)) {
        this.provisionTarget.set(null);
        this.toastService.info(
          `Akun ${target.full_name} sudah tertaut di server. Daftar karyawan diperbarui.`,
        );
      } else {
        this.toastService.error(
          err instanceof Error ? err.message : 'Gagal membuat akun login karyawan.',
        );
      }
    } finally {
      this.provisioning.set(false);
    }
  }

  private async tryRefreshEmployeesFromServer(
    companyId: string,
    fallbackRecord?: EmployeeWithDepartment,
  ): Promise<void> {
    try {
      const latest = await this.adminData.getEmployees(companyId);
      this.employees.set(latest);
      this.layoutContext.activeEmployeeCount.set(
        latest.filter((e) => e.status === 'active').length,
      );
      this.viewState.set(latest.length === 0 ? 'empty' : 'ready');
    } catch {
      if (fallbackRecord) {
        this.employees.update((list) => {
          const exists = list.some((item) => item.id === fallbackRecord.id);
          return exists
            ? list.map((item) => (item.id === fallbackRecord.id ? fallbackRecord : item))
            : [fallbackRecord, ...list];
        });
        this.layoutContext.activeEmployeeCount.set(
          this.employees().filter((e) => e.status === 'active').length,
        );
        this.viewState.set('ready');
      }
    }
  }

  private isAlreadyLinkedAccountError(err: unknown): boolean {
    const raw = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
    return (
      raw.includes('409') ||
      raw.includes('sudah memiliki akun') ||
      raw.includes('sudah tertaut') ||
      raw.includes('already linked')
    );
  }

  protected promptDelete(emp: EmployeeWithDepartment): void {
    this.deleteTarget.set(emp);
  }

  protected async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return;

    this.deleting.set(true);
    try {
      await this.adminData.deleteEmployee(target.id);
      this.employees.update((list) => list.filter((e) => e.id !== target.id));
      this.layoutContext.activeEmployeeCount.set(
        this.employees().filter((e) => e.status === 'active').length,
      );
      this.viewState.set(this.employees().length === 0 ? 'empty' : 'ready');
      this.deleteTarget.set(null);
      await this.tryRefreshEmployeesFromServer(target.company_id);
      this.toastService.success(`Data karyawan ${target.full_name} berhasil dihapus.`);
    } catch (err) {
      this.toastService.error(this.translateQuotaOrRlsError(err));
    } finally {
      this.deleting.set(false);
    }
  }

  private translateQuotaOrRlsError(err: unknown): string {
    const raw = err instanceof Error ? err.message : 'Gagal memproses data karyawan.';
    const lower = raw.toLowerCase();
    if (lower.includes('payroll_items_employee_id_fkey') || lower.includes('foreign key')) {
      return 'Karyawan tidak dapat dihapus karena sudah tercatat pada riwayat siklus gaji. Ubah status menjadi Nonaktif jika sudah tidak aktif bekerja.';
    }
    if (lower.includes('kuota') || lower.includes('max_employees') || lower.includes('upgrade')) {
      return raw.includes('Kuota')
        ? raw
        : 'Kuota karyawan paket tercapai. Upgrade paket untuk menambah karyawan.';
    }
    return raw;
  }
}
