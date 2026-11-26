import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent } from '../../shared/ui/icon/icon';
import { ToastContainerComponent } from '../../shared/ui/toast/toast-container';

interface PublicNavLink {
  label: string;
  mobileLabel: string;
  fragment: string;
}

/**
 * PublicLayout — Sticky 64px navbar matching FigCraft `Public/Landing/Desktop/Navbar` (7555),
 * responsive <768px mobile menu sheet (44px touch targets), centered 1280px slot, and Footer (7657).
 */
@Component({
  selector: 'mnk-public-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    NgOptimizedImage,
    ButtonDirective,
    IconComponent,
    ToastContainerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex min-h-dvh flex-col bg-zinc-50 text-zinc-950',
    '(window:scroll)': 'onWindowScroll()',
    '(document:keydown.escape)': 'closeMobileMenu()',
  },
  template: `
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-zinc-950 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
    >
      Lewati ke konten utama
    </a>

    <!-- Sticky Navbar (64px) -->
    <header
      [class]="
        isScrolled()
          ? 'border-b border-zinc-200 bg-white/95 shadow-[var(--shadow-sm)] backdrop-blur-sm'
          : 'border-b border-zinc-200 bg-white'
      "
      class="sticky top-0 z-20 transition-shadow duration-200 motion-reduce:transition-none"
    >
      <div class="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a
          routerLink="/"
          (click)="closeMobileMenu()"
          aria-label="Monerik Beranda"
          class="inline-flex min-h-11 items-center rounded-lg pr-2"
        >
          <img
            ngSrc="assets/brand/monerik-lockup-light.svg"
            alt="Monerik"
            width="141"
            height="32"
            class="h-8 w-auto"
          />
        </a>

        <nav aria-label="Utama" class="hidden items-center gap-6 md:flex">
          @for (item of navLinks; track item.fragment) {
            <button
              type="button"
              (click)="navigateToSection(item.fragment)"
              class="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950"
            >
              {{ item.label }}
            </button>
          }
        </nav>

        <div class="hidden items-center gap-2.5 md:flex">
          <a routerLink="/login" mnkBtn="secondary" size="md">
            Masuk
          </a>
          <a routerLink="/register-company" mnkBtn="primary" size="md">
            Daftarkan Perusahaan
          </a>
        </div>

        <button
          type="button"
          mnkBtn="secondary"
          size="icon44"
          (click)="toggleMobileMenu()"
          [attr.aria-expanded]="mobileMenuOpen()"
          aria-controls="public-mobile-drawer"
          [attr.aria-label]="mobileMenuOpen() ? 'Tutup menu navigasi' : 'Buka menu navigasi'"
          class="text-zinc-700 md:hidden"
        >
          @if (mobileMenuOpen()) {
            <mnk-icon name="times" size="md" />
          } @else {
            <mnk-icon name="bars" size="md" />
          }
        </button>
      </div>

      @if (mobileMenuOpen()) {
        <div
          id="public-mobile-drawer"
          class="border-t border-zinc-200 bg-white px-4 py-4 md:hidden"
        >
          <nav aria-label="Navigasi Mobile" class="flex flex-col gap-1">
            @for (item of navLinks; track item.fragment) {
              <button
                type="button"
                (click)="navigateToSection(item.fragment)"
                class="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
              >
                {{ item.mobileLabel }}
              </button>
            }
          </nav>

          <div class="mt-4 flex flex-col gap-2 border-t border-zinc-200 pt-4">
            <a
              routerLink="/login"
              mnkBtn="secondary"
              size="lg"
              [block]="true"
              (click)="closeMobileMenu()"
            >
              Masuk ke Akun
            </a>
            <a
              routerLink="/register-company"
              mnkBtn="primary"
              size="lg"
              [block]="true"
              (click)="closeMobileMenu()"
            >
              Daftarkan Perusahaan
            </a>
          </div>
        </div>
      }
    </header>

    <main id="main-content" class="flex-1">
      <div class="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <router-outlet />
      </div>
    </main>

    <!-- Footer matching FigCraft 7657 -->
    <footer class="border-t border-zinc-200 bg-white">
      <div class="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 px-4 py-5 sm:px-6 md:flex-row md:items-center lg:px-8">
        <p class="text-[13px] text-zinc-600">
          &copy; 2026 Monerik &mdash; Infrastruktur Payroll Multi-Tenant Indonesia
        </p>

        <div class="flex flex-wrap items-center gap-4 text-[13px] font-medium text-zinc-600">
          <button type="button" (click)="navigateToSection('fitur')" class="hover:text-zinc-950">
            Produk
          </button>
          <span aria-hidden="true" class="text-zinc-300">&bull;</span>
          <button type="button" (click)="navigateToSection('keamanan')" class="hover:text-zinc-950">
            Keamanan &amp; RLS
          </button>
          <span aria-hidden="true" class="text-zinc-300">&bull;</span>
          <button type="button" (click)="navigateToSection('harga')" class="hover:text-zinc-950">
            Harga
          </button>
          <span aria-hidden="true" class="text-zinc-300">&bull;</span>
          <a routerLink="/login" class="text-emerald-700 hover:underline">
            Portal Akun
          </a>
        </div>

        <div class="inline-flex h-[26px] items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3">
          <span class="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true"></span>
          <span class="text-xs font-medium text-emerald-700">Sistem Operasional</span>
        </div>
      </div>
    </footer>

    <mnk-toast-container placement="top-right" />
  `,
})
export class PublicLayoutComponent {
  private readonly router = inject(Router);

  protected readonly mobileMenuOpen = signal(false);
  protected readonly isScrolled = signal(false);

  protected readonly navLinks: readonly PublicNavLink[] = [
    { label: 'Fitur', mobileLabel: 'Fitur', fragment: 'fitur' },
    { label: 'Keamanan', mobileLabel: 'Keamanan & Kepatuhan', fragment: 'keamanan' },
    { label: 'Harga', mobileLabel: 'Harga Paket', fragment: 'harga' },
  ];

  protected onWindowScroll(): void {
    const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.isScrolled.set(scrollY > 8);
  }

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  protected closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected navigateToSection(fragment: string): void {
    this.closeMobileMenu();
    void this.router.navigate(['/'], { fragment });
  }
}
