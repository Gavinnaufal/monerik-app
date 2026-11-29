import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent, MonerikIconName } from '../../shared/ui/icon/icon';
import { ToastContainerComponent } from '../../shared/ui/toast/toast-container';

interface SidebarNavItem {
  label: string;
  route: string;
  icon: MonerikIconName;
  badgeCount?: number;
}

/**
 * AppShellLayout (Desktop-First) — Independent scrolling sidebar (240px / 72px collapsed / mobile drawer),
 * sticky 64px topbar with breadcrumb & quick-action slot, matching FigCraft `Admin/Dashboard/Desktop/Sidebar` (389)
 * and `04 Components` icons & buttons.
 */
@Component({
  selector: 'mnk-app-shell-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgOptimizedImage,
    ButtonDirective,
    IconComponent,
    ToastContainerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex h-dvh overflow-hidden bg-zinc-50 text-zinc-950',
    '(window:resize)': 'syncResponsiveSidebar()',
    '(document:keydown.escape)': 'closeMobileDrawer()',
  },
  template: `
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-zinc-950 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
    >
      Lewati ke konten utama
    </a>

    @if (mobileDrawerOpen()) {
      <div
        (click)="closeMobileDrawer()"
        aria-hidden="true"
        class="fixed inset-0 z-30 bg-zinc-950/50 transition-opacity duration-300 motion-reduce:transition-none md:hidden"
      ></div>
    }

    <!-- Left Sidebar (240px expanded / 72px collapsed) -->
    <aside
      id="app-sidebar"
      aria-label="Navigasi Ruang Kerja"
      [class]="sidebarContainerClass()"
      class="fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col justify-between border-r border-zinc-200 bg-white transition-[width,transform] duration-200 ease-out motion-reduce:transition-none md:static"
    >
      <div class="flex min-h-0 flex-1 flex-col">
        <!-- Brand Header Row (64px, seamless per FigCraft 8046) -->
        <div
          [class]="effectiveCollapsed() ? 'justify-center px-3' : 'justify-between px-4'"
          class="flex h-16 shrink-0 items-center"
        >
          @if (effectiveCollapsed()) {
            <a
              [routerLink]="homeRoute()"
              aria-label="Monerik Beranda"
              class="inline-flex h-10 w-10 items-center justify-center rounded-lg"
            >
              <img
                ngSrc="assets/brand/monerik-app-icon.svg"
                alt="Monerik"
                width="32"
                height="32"
                class="h-8 w-8"
              />
            </a>
          } @else {
            <a
              [routerLink]="homeRoute()"
              (click)="closeMobileDrawer()"
              aria-label="Monerik Beranda"
              class="inline-flex min-h-10 items-center rounded-lg"
            >
              <img
                ngSrc="assets/brand/monerik-lockup-light.svg"
                alt="Monerik"
                width="124"
                height="28"
                class="h-7 w-auto"
              />
            </a>

            <button
              type="button"
              (click)="layoutContext.toggleSidebarCollapsed()"
              aria-label="Kecilkan sidebar menjadi 72px"
              title="Kecilkan sidebar (72px)"
              class="hidden h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 lg:inline-flex"
            >
              <mnk-icon name="angle-double-left" size="sm" />
            </button>

            <button
              type="button"
              (click)="closeMobileDrawer()"
              aria-label="Tutup menu samping"
              class="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 md:hidden"
            >
              <mnk-icon name="times" size="md" />
            </button>
          }
        </div>

        @if (effectiveCollapsed()) {
          <div class="hidden justify-center pt-3 lg:flex">
            <button
              type="button"
              (click)="layoutContext.toggleSidebarCollapsed()"
              aria-label="Perluas sidebar menjadi 240px"
              title="Perluas sidebar"
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon name="angle-double-right" size="sm" />
            </button>
          </div>
        }

        <!-- Tenant Switcher (FigCraft Sidebar/TenantSwitcher 8061: #F4F4F5, company name top + role caption below) -->
        <div [class]="effectiveCollapsed() ? 'px-3 pt-2' : 'px-3 pt-1'">
          @if (isSuperadmin()) {
            @if (effectiveCollapsed()) {
              <div
                title="SUPERADMIN • Platform Governance"
                class="flex h-10 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-emerald-700"
              >
                <mnk-icon name="shield" size="sm" />
              </div>
            } @else {
              <div class="rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-[13px] font-medium text-zinc-950">
                    Platform Monerik
                  </span>
                  <mnk-icon name="chevron-down" size="xs" class="text-zinc-500" />
                </div>
                <p class="mt-0.5 text-[11px] font-medium uppercase tracking-[0.04em] text-emerald-700">
                  SUPERADMIN
                </p>
              </div>
            }
          } @else {
            @if (effectiveCollapsed()) {
              <div
                [title]="(layoutContext.activeCompany().name || 'Workspace') + ' (' + companyStatusLabel() + ')'"
                class="flex h-10 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-950"
              >
                @if (companyLogoUrl(); as logo) {
                  <img
                    [src]="logo"
                    [alt]="'Logo ' + (layoutContext.activeCompany().name || 'Perusahaan')"
                    (error)="onLogoError(logo)"
                    class="h-full w-full object-contain p-1"
                  />
                } @else {
                  <span>{{ companyInitials() }}</span>
                }
              </div>
            } @else {
              <div class="rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2.5">
                <div class="flex items-center gap-2.5">
                  <div class="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white text-xs font-medium text-emerald-700">
                    @if (companyLogoUrl(); as logo) {
                      <img
                        [src]="logo"
                        [alt]="'Logo ' + (layoutContext.activeCompany().name || 'Perusahaan')"
                        (error)="onLogoError(logo)"
                        class="h-full w-full object-contain p-0.5"
                      />
                    } @else {
                      <span>{{ companyInitials() }}</span>
                    }
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-[13px] font-medium text-zinc-950">
                      {{ layoutContext.activeCompany().name || 'Workspace Monerik' }}
                    </p>
                    <div class="mt-0.5 flex items-center justify-between gap-2">
                      <span class="text-[11px] font-medium uppercase tracking-[0.04em] text-emerald-700">
                        COMPANY ADMIN
                      </span>
                      @if (layoutContext.activeCompany().status !== 'active') {
                        <span class="text-[11px] font-medium text-red-700">
                          {{ companyStatusLabel() }}
                        </span>
                      }
                    </div>
                  </div>
                </div>
              </div>
            }
          }
        </div>

        <!-- Navigation Items matching FigCraft Active=#ECFDF5 border=#A7F3D0 text=#047857 -->
        <nav aria-label="Menu Utama" class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          @for (item of navItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="bg-emerald-50 border-emerald-200 text-emerald-700 font-medium hover:bg-emerald-50 hover:text-emerald-700"
              [routerLinkActiveOptions]="{ exact: item.route === '/admin/dashboard' || item.route === '/superadmin/dashboard' }"
              #rla="routerLinkActive"
              (click)="closeMobileDrawer()"
              [title]="effectiveCollapsed() ? item.label : ''"
              [attr.aria-label]="effectiveCollapsed() ? item.label : null"
              [class]="effectiveCollapsed() ? 'justify-center px-0' : 'justify-between px-3'"
              class="group relative flex min-h-10 items-center rounded-lg border border-transparent text-[13px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <span class="flex min-w-0 items-center gap-2.5">
                <mnk-icon
                  [name]="item.icon"
                  size="sm"
                  [class]="rla.isActive ? 'text-emerald-600' : 'text-zinc-500 group-hover:text-zinc-950'"
                />
                @if (!effectiveCollapsed()) {
                  <span class="truncate">{{ item.label }}</span>
                }
              </span>

              @if (!effectiveCollapsed() && item.badgeCount !== undefined && item.badgeCount > 0) {
                <span
                  [class]="
                    rla.isActive
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-zinc-100 text-zinc-700 group-hover:bg-zinc-200'
                  "
                  class="tabular-nums rounded-full px-2 py-0.5 text-[11px] font-medium"
                >
                  {{ item.badgeCount }}
                </span>
              }
            </a>
          }
        </nav>
      </div>

      <!-- Sidebar User Footer (FigCraft 8107: clean hairline divider + name + uppercase role) -->
      <div class="shrink-0 border-t border-zinc-200 px-3 py-3">
        @if (effectiveCollapsed()) {
          <div class="flex flex-col items-center gap-2">
            <div
              [title]="layoutContext.activeProfile().full_name"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-950"
            >
              {{ layoutContext.initials() }}
            </div>
            <button
              type="button"
              (click)="onSignOut()"
              aria-label="Keluar dari akun"
              title="Keluar"
              class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon name="sign-out" size="sm" />
            </button>
          </div>
        } @else {
          <div class="flex items-center justify-between gap-2 px-1">
            <div class="min-w-0">
              <p class="truncate text-[13px] font-medium text-zinc-950">
                {{ layoutContext.activeProfile().full_name || 'Pengguna' }}
              </p>
              <p class="mt-0.5 truncate text-[11px] font-medium uppercase tracking-[0.04em] text-zinc-500">
                {{ layoutContext.roleLabel() || 'MEMUAT...' }}
              </p>
            </div>
            <button
              type="button"
              (click)="onSignOut()"
              aria-label="Keluar dari akun"
              title="Keluar"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon name="sign-out" size="sm" />
            </button>
          </div>
        }
      </div>
    </aside>

    <!-- Main Column: Sticky Topbar (64px) + Independent Scrollable Canvas -->
    <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header class="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 sm:px-6 lg:px-8">
        <div class="flex min-w-0 items-center gap-3">
          <button
            type="button"
            mnkBtn="secondary"
            size="icon44"
            (click)="openMobileDrawer()"
            [attr.aria-expanded]="mobileDrawerOpen()"
            aria-controls="app-sidebar"
            aria-label="Buka menu navigasi"
            class="text-zinc-700 md:hidden"
          >
            <mnk-icon name="bars" size="md" />
          </button>

          <nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-2 text-[13px]">
            @for (crumb of layoutContext.breadcrumbs(); track crumb.label; let last = $last) {
              @if (crumb.route && !last) {
                <a
                  [routerLink]="crumb.route"
                  class="hidden truncate text-zinc-500 transition-colors hover:text-zinc-950 sm:inline"
                >
                  {{ crumb.label }}
                </a>
                <span aria-hidden="true" class="hidden text-zinc-300 sm:inline">/</span>
              } @else {
                <span
                  [class]="last ? 'font-medium text-zinc-950' : 'text-zinc-500'"
                  class="truncate"
                >
                  {{ crumb.label }}
                </span>
              }
            }
          </nav>
        </div>

        <div class="flex shrink-0 items-center gap-2 sm:gap-3">
          <ng-content select="[topbar-actions]" />

          @if (layoutContext.quickAction(); as action) {
            <button
              type="button"
              mnkBtn="primary"
              size="md"
              (click)="triggerQuickAction()"
            >
              <mnk-icon name="plus" size="sm" />
              <span class="hidden sm:inline">{{ action.label }}</span>
              <span class="sm:hidden">Baru</span>
            </button>
          }

          <div
            [title]="layoutContext.activeProfile().full_name + ' • ' + layoutContext.roleLabel()"
            class="hidden h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-xs font-medium text-zinc-950 sm:inline-flex"
          >
            {{ layoutContext.initials() }}
          </div>
        </div>
      </header>

      <main id="main-content" class="flex-1 overflow-y-auto bg-zinc-50">
        <div class="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8">
          <router-outlet />
        </div>
      </main>
    </div>

    <mnk-toast-container placement="top-right" />
  `,
})
export class AppShellLayoutComponent {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly layoutContext = inject(LayoutContextService);

  protected readonly mobileDrawerOpen = signal(false);
  protected readonly failedLogoUrl = signal<string | null>(null);
  protected readonly viewportWidth = signal(
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );

  protected readonly companyLogoUrl = computed(() => {
    const raw = this.layoutContext.activeCompany().logo_url?.trim() || null;
    if (!raw || raw === this.failedLogoUrl()) {
      return null;
    }
    return raw;
  });

  protected readonly isTabletAutoCollapsed = computed(() => {
    const width = this.viewportWidth();
    return width >= 768 && width < 1024;
  });

  protected readonly effectiveCollapsed = computed(() => {
    if (this.viewportWidth() < 768) {
      return false;
    }
    return this.isTabletAutoCollapsed() || this.layoutContext.sidebarCollapsed();
  });

  protected readonly isSuperadmin = computed(
    () => this.layoutContext.activeProfile().role === 'superadmin',
  );

  protected readonly homeRoute = computed(() =>
    this.isSuperadmin() ? '/superadmin/dashboard' : '/admin/dashboard',
  );

  protected readonly companyInitials = computed(() => {
    const words = this.layoutContext.activeCompany().name.trim().split(/\s+/);
    return words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'PT';
  });

  protected readonly companyStatusLabel = computed(() =>
    this.layoutContext.activeCompany().status === 'active' ? 'Aktif' : 'Ditangguhkan',
  );

  protected readonly navItems = computed<readonly SidebarNavItem[]>(() => {
    if (this.isSuperadmin()) {
      return [
        {
          label: 'Dashboard',
          route: '/superadmin/dashboard',
          icon: 'th-large',
        },
        {
          label: 'Manajemen Tenant',
          route: '/superadmin/tenants',
          icon: 'building',
        },
      ];
    }

    return [
      {
        label: 'Dashboard',
        route: '/admin/dashboard',
        icon: 'th-large',
      },
      {
        label: 'Karyawan',
        route: '/admin/employees',
        icon: 'users',
        badgeCount: this.layoutContext.activeEmployeeCount(),
      },
      {
        label: 'Siklus Gaji',
        route: '/admin/payroll',
        icon: 'calendar-clock',
      },
      {
        label: 'Reimbursement',
        route: '/admin/reimbursements',
        icon: 'receipt',
        badgeCount: this.layoutContext.pendingReimbursementCount(),
      },
      {
        label: 'Audit Log',
        route: '/admin/audit-logs',
        icon: 'history',
      },
      {
        label: 'Pengaturan',
        route: '/admin/settings',
        icon: 'cog',
      },
    ];
  });

  protected sidebarContainerClass(): string {
    const widthClass = this.effectiveCollapsed() ? 'md:w-[72px]' : 'md:w-60';
    const drawerClass = this.mobileDrawerOpen()
      ? 'w-60 translate-x-0'
      : 'w-60 -translate-x-full md:translate-x-0';
    return `${widthClass} ${drawerClass}`;
  }

  protected syncResponsiveSidebar(): void {
    if (typeof window === 'undefined') return;
    this.viewportWidth.set(window.innerWidth);
    if (window.innerWidth >= 768 && this.mobileDrawerOpen()) {
      this.mobileDrawerOpen.set(false);
    }
  }

  protected openMobileDrawer(): void {
    this.mobileDrawerOpen.set(true);
  }

  protected closeMobileDrawer(): void {
    this.mobileDrawerOpen.set(false);
  }

  protected onLogoError(url: string): void {
    this.failedLogoUrl.set(url);
  }

  protected triggerQuickAction(): void {
    const action = this.layoutContext.quickAction();
    if (!action) return;
    if (action.onClick) {
      action.onClick();
      return;
    }
    if (action.route) {
      void this.router.navigate([action.route]);
    }
  }

  protected async onSignOut(): Promise<void> {
    await this.authService.signOut();
    await this.router.navigate(['/login']);
  }
}
