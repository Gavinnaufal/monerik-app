import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LayoutContextService } from '../../core/services/layout-context.service';
import { IconComponent, MonerikIconName } from '../../shared/ui/icon/icon';
import { ToastContainerComponent } from '../../shared/ui/toast/toast-container';
import { ToastService } from '../../shared/ui/toast/toast.service';

interface EmployeeTabItem {
  label: string;
  route: string;
  icon: MonerikIconName;
}

/**
 * EmployeePortalLayout (Mobile-First) — StickyTopNav64px on desktop + MobileBottomNav/3Tabs/Default (1565)
 * matching FigCraft Page 09 Screens & Page 04 Components.
 */
@Component({
  selector: 'mnk-employee-portal-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgOptimizedImage,
    IconComponent,
    ToastContainerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex min-h-dvh flex-col bg-zinc-50 text-zinc-950 overscroll-y-contain',
  },
  template: `
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-zinc-950 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
    >
      Lewati ke konten utama
    </a>

    <!-- Sticky Top App Bar (56px mobile; 64px tablet/desktop matching StickyTopNav64px) -->
    <header class="sticky top-0 z-20 border-b border-zinc-200 bg-white pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 md:h-16 lg:px-8">
        <!-- Mobile (< 768px) -->
        <div class="flex min-w-0 items-center gap-3 md:hidden">
          <a
            routerLink="/employee/payslips"
            aria-label="Beranda Portal Karyawan"
            class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          >
            <img
              ngSrc="assets/brand/monerik-app-icon.svg"
              alt="Monerik"
              width="28"
              height="28"
              class="h-7 w-7"
            />
          </a>
          <div class="min-w-0">
            <h1 class="truncate text-sm font-semibold leading-5 text-zinc-950">
              {{ layoutContext.mobilePageTitle() || 'Portal Karyawan' }}
            </h1>
            <p class="truncate text-xs leading-4 text-zinc-600">
              {{ layoutContext.activeCompany().name || '—' }}
            </p>
          </div>
        </div>

        <!-- Desktop Brand Lockup -->
        <a
          routerLink="/employee/payslips"
          aria-label="Monerik Portal Karyawan"
          class="hidden min-h-11 items-center rounded-lg md:inline-flex"
        >
          <img
            ngSrc="assets/brand/monerik-lockup-light.svg"
            alt="Monerik"
            width="124"
            height="28"
            class="h-7 w-auto"
          />
        </a>

        <!-- Desktop 3-Tabs matching FigCraft Layout/EmployeePortal/Desktop/Horizontal3Tabs -->
        <nav
          aria-label="Navigasi Portal Karyawan Desktop"
          class="hidden items-center gap-2 md:flex"
        >
          @for (tab of tabs; track tab.route) {
            <a
              [routerLink]="tab.route"
              routerLinkActive="bg-emerald-50 text-emerald-700 font-medium border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
              #rla="routerLinkActive"
              class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-3 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
            >
              <mnk-icon
                [name]="tab.icon"
                size="sm"
                [class]="rla.isActive ? 'text-emerald-600' : 'text-zinc-500'"
              />
              <span>{{ tab.label }}</span>
            </a>
          }
        </nav>

        <!-- Right User Pill & Utility Actions (clean subtle icon controls matching FigCraft 9230) -->
        <div class="flex shrink-0 items-center gap-2">
          <span class="hidden text-[13px] text-zinc-700 lg:inline">
            {{ layoutContext.activeProfile().full_name || 'Karyawan' }} &bull;
            {{ layoutContext.activeCompany().name || '—' }}
          </span>

          <button
            type="button"
            (click)="onNotificationClick()"
            aria-label="Notifikasi slip gaji dan klaim"
            class="relative inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 md:h-9 md:w-9"
          >
            <mnk-icon name="bell" size="sm" />
            @if (layoutContext.unreadNotificationCount() > 0) {
              <span
                class="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-white md:top-2 md:right-2"
                aria-hidden="true"
              ></span>
            }
          </button>

          <button
            type="button"
            (click)="onSignOut()"
            aria-label="Keluar dari akun"
            title="Keluar"
            class="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 md:h-9 md:w-9"
          >
            <mnk-icon name="sign-out" size="sm" />
          </button>
        </div>
      </div>
    </header>

    <main id="main-content" class="flex-1 pb-24 md:pb-10">
      <div class="mx-auto w-full max-w-[640px] px-4 pt-4 sm:px-6 lg:max-w-[1200px] lg:px-8 lg:pt-6">
        <router-outlet />
      </div>
    </main>

    <!-- Fixed Mobile Bottom Navigation (MobileBottomNav/3Tabs/Default 1565) -->
    <nav
      aria-label="Navigasi Portal Karyawan"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div class="grid h-16 grid-cols-3 items-stretch">
        @for (tab of tabs; track tab.route) {
          <a
            [routerLink]="tab.route"
            routerLinkActive="text-emerald-700 font-medium"
            #mRla="routerLinkActive"
            class="relative flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-950"
          >
            @if (mRla.isActive) {
              <span
                aria-hidden="true"
                class="absolute top-0 h-0.5 w-10 rounded-full bg-emerald-600"
              ></span>
            }

            <mnk-icon
              [name]="tab.icon"
              size="md"
              [class]="mRla.isActive ? 'text-emerald-600' : 'text-zinc-500'"
            />

            <span class="truncate">{{ tab.label }}</span>
          </a>
        }
      </div>
    </nav>

    <mnk-toast-container placement="above-bottom-nav" />
  `,
})
export class EmployeePortalLayoutComponent {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly layoutContext = inject(LayoutContextService);
  private readonly toastService = inject(ToastService);

  protected readonly tabs: readonly EmployeeTabItem[] = [
    { label: 'Slip Gaji', route: '/employee/payslips', icon: 'file-pdf' },
    { label: 'Reimbursement', route: '/employee/reimbursements', icon: 'receipt' },
    { label: 'Profil & Rekening', route: '/employee/profile', icon: 'user' },
  ];

  protected onNotificationClick(): void {
    this.toastService.info('Slip gaji November 2026 telah diterbitkan dan siap diunduh.');
  }

  protected async onSignOut(): Promise<void> {
    await this.authService.signOut();
    await this.router.navigate(['/login']);
  }
}
