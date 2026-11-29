import { DOCUMENT, NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent, MonerikIconName } from '../../shared/ui/icon/icon';
import { ToastService } from '../../shared/ui/toast/toast.service';

interface HeroPreviewCardItem {
  icon: MonerikIconName;
  title: string;
}

interface FeatureAccordionItem {
  icon: MonerikIconName;
  title: string;
  description: string;
  badge: string;
}

interface WorkflowStepItem {
  num: string;
  overline: string;
  title: string;
  description: string;
  windowMetric: string;
}

/**
 * Public Landing Page — Full-bleed edge-to-edge synchronization with FigCraft Page 07
 * `Public/Landing/Default - Desktop` (7554), including interactive dual marquee,
 * smooth accordions, auto-playing workflow rail, and exported FigCraft device mockups.
 */
@Component({
  selector: 'mnk-landing-page',
  imports: [NgOptimizedImage, RouterLink, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:scroll)': 'onWindowScroll()',
    '(window:resize)': 'onWindowScroll()',
  },
  template: `
    <div class="overflow-x-clip">
      <!-- 1. Hero Section (FigCraft 7571 — Open #FAFAFA stage + full-bleed laptop held by hands) -->
      <section class="relative overflow-hidden bg-zinc-50 pt-10 pb-0 sm:pt-14">
        <!-- Corner atmospheric mint accents & watermark ticker matching FigCraft 7572 -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -top-20 -left-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-44 -left-28 hidden h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl lg:block"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-36 -right-24 hidden h-72 w-72 rounded-full border-[24px] border-emerald-500/15 lg:block"
        ></div>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-14 -left-24 z-0 hidden w-[360px] -rotate-[32deg] overflow-hidden bg-zinc-950 py-2 text-white select-none lg:block"
        >
          <div class="mnk-marquee-track-ribbon flex items-center text-[11px] font-medium uppercase tracking-[0.18em]">
            <span class="inline-flex shrink-0 items-center gap-4 pr-4">
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
            </span>
            <span class="inline-flex shrink-0 items-center gap-4 pr-4">
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
              <span>Monerik</span><span class="text-zinc-500">&bull;</span>
            </span>
          </div>
        </div>
        <img
          ngSrc="assets/brand/monerik-mark-light.svg"
          alt=""
          aria-hidden="true"
          width="44"
          height="34"
          class="pointer-events-none absolute top-6 right-6 hidden h-8 w-auto opacity-90 lg:block"
        />

        <!-- Centered Hero Headline & CTAs -->
        <div class="mnk-animate-fade-up relative z-10 mx-auto flex max-w-[872px] flex-col items-center px-4 text-center sm:px-6">
          <h1 class="text-3xl font-medium tracking-[-0.02em] text-zinc-950 sm:text-[46px] sm:leading-[54px]">
            Kelola Gaji Karyawan Anda Lebih Terstruktur Dengan
            <span class="text-zinc-950 underline decoration-emerald-500/50 decoration-2 underline-offset-4">Monerik</span>
          </h1>

          <div class="mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              routerLink="/register-company"
              mnkBtn="primary"
              size="lg"
              class="transition-transform duration-150 hover:-translate-y-0.5"
            >
              Daftarkan Perusahaan
            </a>
            <a
              routerLink="/login"
              mnkBtn="secondary"
              size="lg"
              class="transition-transform duration-150 hover:-translate-y-0.5"
            >
              Masuk ke Workspace
            </a>
          </div>
        </div>

        <!-- Edge-to-edge Laptop Mockup Held by Two Hands (FigCraft 10251: full section width, bottom flush) -->
        <div class="relative z-10 mt-6 w-full sm:mt-8">
          <img
            ngSrc="assets/mockups/landing-hero-laptop.png"
            alt="Pratinjau Dashboard Monerik pada Laptop"
            width="1442"
            height="513"
            priority
            class="block h-auto w-full object-cover object-bottom select-none"
          />
        </div>
      </section>

      <!-- 2. Problem vs Solution Section (FigCraft 7597 — Emerald band & iPhone ABOVE backmost marquee cards) -->
      <section
        id="masalah"
        class="relative isolate overflow-hidden border-y border-zinc-200 bg-white"
      >
        <!-- Left Emerald vertical band touching top-to-bottom on desktop (z-10: sits OVER marquee cards z-0) -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-[29%] bg-emerald-600 lg:block"
        ></div>

        <!-- Top-left dark M mark matching FigCraft 10603 (z-30: above emerald band) -->
        <img
          ngSrc="assets/brand/monerik-mark-mono.svg"
          alt=""
          aria-hidden="true"
          width="44"
          height="34"
          class="pointer-events-none absolute top-6 left-7 z-30 hidden h-8 w-auto opacity-85 lg:block"
        />

        <!-- Mobile/Tablet Emerald header block with handheld mockup (z-10: above cards z-0) -->
        <div class="relative z-10 bg-emerald-600 pt-8 lg:hidden">
          <img
            ngSrc="assets/mockups/landing-mobile-payslip.png"
            alt="Tampilan Slip Gaji Karyawan Mobile-First Monerik"
            width="997"
            height="980"
            class="mx-auto block h-auto w-full max-w-[420px] object-contain"
          />
        </div>

        <!-- Desktop edge-pinned Handheld Mobile Payslip Mockup (z-20: sits OVER emerald band z-10 & cards z-0) -->
        <img
          ngSrc="assets/mockups/landing-mobile-payslip.png"
          alt="Tampilan Slip Gaji Karyawan Mobile-First Monerik"
          width="997"
          height="980"
          class="pointer-events-none hidden lg:block lg:absolute lg:bottom-0 lg:left-0 lg:z-20 lg:h-full lg:max-h-[820px] lg:w-auto lg:max-w-[58%] lg:object-contain lg:object-left-bottom select-none"
        />

        <!-- Content Wrapper: Heading on right (z-20) + Full-width Dual Infinite Marquee in the very back (z-0) -->
        <div class="relative py-12 sm:py-16 lg:py-20">
          <div class="relative z-20 px-4 sm:px-6 lg:ml-[48%] lg:pr-12">
            <h2 class="text-2xl font-medium tracking-[-0.015em] text-zinc-950 sm:text-[32px] sm:leading-[40px]">
              Payroll Rapi dalam 15 Menit
            </h2>
            <p class="mt-2 text-lg font-medium leading-7 text-zinc-950 sm:text-[22px] sm:leading-8">
              Hitung gaji dan kirim slip otomatis dengan MONERIK,
              <span class="text-red-600">tanpa rumus Excel</span>
            </p>
          </div>

          <!-- Dual Interactive Marquee Rows (z-0: strictly BEHIND left emerald band z-10 & handheld iPhone z-20) -->
          <div class="mnk-marquee-viewport relative z-0 mt-8 space-y-4 overflow-hidden py-1">
            <!-- Row 1: Scroll Left -->
            <div class="mnk-marquee-track-left gap-4 pl-4 sm:pl-6 lg:pl-10">
              @for (card of previewCards; track card.title) {
                <article class="group flex h-[200px] w-[236px] shrink-0 flex-col justify-between rounded-[24px] border border-zinc-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 sm:h-[224px] sm:w-[250px]">
                  <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <mnk-icon [name]="card.icon" size="md" />
                  </div>
                  <h3 class="text-base font-medium leading-6 text-zinc-950 sm:text-lg">
                    {{ card.title }}
                  </h3>
                </article>
              }
              @for (card of previewCards; track 'dup1-' + card.title) {
                <article aria-hidden="true" class="group flex h-[200px] w-[236px] shrink-0 flex-col justify-between rounded-[24px] border border-zinc-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 sm:h-[224px] sm:w-[250px]">
                  <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <mnk-icon [name]="card.icon" size="md" />
                  </div>
                  <p class="text-base font-medium leading-6 text-zinc-950 sm:text-lg">
                    {{ card.title }}
                  </p>
                </article>
              }
            </div>

            <!-- Row 2: Scroll Right (reversed order for visual variety) -->
            <div class="mnk-marquee-track-right gap-4 pl-4 sm:pl-6 lg:pl-10">
              @for (card of previewCardsReversed; track card.title) {
                <article class="group flex h-[200px] w-[236px] shrink-0 flex-col justify-between rounded-[24px] border border-zinc-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 sm:h-[224px] sm:w-[250px]">
                  <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <mnk-icon [name]="card.icon" size="md" />
                  </div>
                  <h3 class="text-base font-medium leading-6 text-zinc-950 sm:text-lg">
                    {{ card.title }}
                  </h3>
                </article>
              }
              @for (card of previewCardsReversed; track 'dup2-' + card.title) {
                <article aria-hidden="true" class="group flex h-[200px] w-[236px] shrink-0 flex-col justify-between rounded-[24px] border border-zinc-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 sm:h-[224px] sm:w-[250px]">
                  <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                    <mnk-icon [name]="card.icon" size="md" />
                  </div>
                  <p class="text-base font-medium leading-6 text-zinc-950 sm:text-lg">
                    {{ card.title }}
                  </p>
                </article>
              }
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Workflow 4 Langkah (Sticky PPT Scroll-Snap + Multi-Layer Parallax Scrollytelling) -->
      <section
        #workflowSection
        id="alur"
        class="relative scroll-mt-16 border-b border-zinc-200 bg-white py-16 sm:py-20 lg:h-[310vh] lg:overflow-x-clip lg:py-0"
      >
        <!-- 4 Desktop PPT Scroll-Snap Slide Anchors -->
        <div class="pointer-events-none hidden lg:block" aria-hidden="true">
          <div class="mnk-workflow-snap absolute top-0 left-0 h-[72vh] w-px"></div>
          <div class="mnk-workflow-snap absolute top-[72vh] left-0 h-[72vh] w-px"></div>
          <div class="mnk-workflow-snap absolute top-[144vh] left-0 h-[72vh] w-px"></div>
          <div class="mnk-workflow-snap absolute top-[216vh] left-0 h-[72vh] w-px"></div>
        </div>

        <!-- Sticky Full-Viewport Presentation Stage -->
        <div class="relative lg:sticky lg:top-16 lg:z-10 lg:flex lg:min-h-[calc(100dvh-64px)] lg:items-center lg:overflow-x-clip lg:py-8">
          <!-- Subtle Parallax Background Watermark Slide Numeral -->
          <div
            aria-hidden="true"
            [style.transform]="'translate3d(0, ' + parallaxBgY() + 'px, 0)'"
            class="mnk-parallax-layer pointer-events-none absolute top-1/2 right-8 hidden -translate-y-1/2 select-none lg:block"
          >
            <span class="fintech-number text-[220px] leading-none font-medium tracking-tighter text-zinc-100/80">
              0{{ activeWorkflowIndex() + 1 }}
            </span>
          </div>

          <div class="relative z-10 mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div class="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
              <h2 class="text-2xl font-medium tracking-[-0.015em] text-zinc-950 sm:text-[32px] sm:leading-[40px]">
                Alur Penggajian Rapi dalam 4 Langkah
              </h2>

              <div class="inline-flex items-center gap-2">
                <button
                  type="button"
                  mnkBtn="secondary"
                  size="sm"
                  (click)="prevWorkflowStep()"
                  aria-label="Langkah sebelumnya"
                >
                  <mnk-icon name="chevron-left" size="xs" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  mnkBtn="secondary"
                  size="sm"
                  (click)="toggleAutoPlay()"
                >
                  <span>{{ isAutoPlaying() ? 'Jeda Demo' : 'Putar Otomatis' }}</span>
                </button>
                <button
                  type="button"
                  mnkBtn="secondary"
                  size="sm"
                  (click)="nextWorkflowStep()"
                  aria-label="Langkah berikutnya"
                >
                  <span>Berikutnya</span>
                  <mnk-icon name="chevron-right" size="xs" />
                </button>
              </div>
            </div>

            <div class="mt-8 grid grid-cols-1 items-center gap-6 lg:mt-10 lg:grid-cols-12">
              <!-- Left 6 Cols: Interactive macOS Browser Mockup Stage with Parallax Depth -->
              <div
                [style.transform]="'translate3d(0, ' + parallaxStageY() + 'px, 0)'"
                class="mnk-parallax-layer order-2 rounded-2xl border border-zinc-200 bg-zinc-100/85 p-4 transition-transform duration-150 ease-out sm:p-5 lg:order-1 lg:col-span-6"
              >
                @if (workflowSteps[activeWorkflowIndex()]; as current) {
                  <div class="flex items-center justify-between gap-4">
                    <p class="text-[13px] font-medium text-zinc-700">
                      Langkah {{ current.num }} &mdash; {{ current.title }}
                    </p>
                    <span class="fintech-number text-[13px] font-medium text-emerald-700">
                      {{ current.num }} / 04
                    </span>
                  </div>

                  <div class="mt-2.5 flex items-center gap-1.5">
                    @for (step of workflowSteps; track step.num; let idx = $index) {
                      <button
                        type="button"
                        (click)="selectWorkflowStep(idx)"
                        [attr.aria-label]="'Buka Langkah ' + step.num"
                        [class]="
                          activeWorkflowIndex() === idx
                            ? 'w-8 bg-emerald-600'
                            : 'w-3 bg-zinc-300 hover:bg-zinc-400'
                        "
                        class="h-1.5 rounded-full transition-all duration-300"
                      ></button>
                    }
                  </div>

                  <div class="mt-4 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                    <!-- Window Chrome -->
                    <div class="flex h-10 items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3.5">
                      <div class="flex items-center gap-1.5" aria-hidden="true">
                        <span class="h-2.5 w-2.5 rounded-full bg-zinc-300"></span>
                        <span class="h-2.5 w-2.5 rounded-full bg-zinc-300"></span>
                        <span class="h-2.5 w-2.5 rounded-full bg-zinc-300"></span>
                      </div>
                      <span class="text-[11px] font-medium text-zinc-500">
                        app.monerik.id &middot; PT Kreasi Nusantara Digital
                      </span>
                      <span class="inline-flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-[10px] font-medium text-zinc-700">
                        RH
                      </span>
                    </div>

                    <!-- Dynamic Step Screen Preview with Inner Parallax Layer -->
                    @for (idx of [activeWorkflowIndex()]; track idx) {
                      <div
                        [style.transform]="'translate3d(0, ' + parallaxInnerY() + 'px, 0)'"
                        class="mnk-animate-stage mnk-parallax-layer p-4 sm:p-5"
                      >
                        @switch (idx) {
                          @case (0) {
                            <div class="space-y-4">
                              <div class="flex items-center justify-between gap-2">
                                <p class="text-sm font-medium text-zinc-950">Pengaturan Perusahaan &amp; Departemen</p>
                                <span class="rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white">
                                  + Tambah Karyawan
                                </span>
                              </div>
                              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">KOP SLIP RESMI</p>
                                  <p class="mt-1 text-xs font-medium text-zinc-950">PT Kreasi Nusantara Digital</p>
                                  <p class="text-[11px] text-zinc-500">Teknologi &amp; Layanan Digital</p>
                                </div>
                                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">DEPARTEMEN AKTIF (4)</p>
                                  <p class="mt-1 text-xs text-zinc-700">Engineering &bull; Operations &bull; Marketing &bull; Finance</p>
                                </div>
                              </div>
                              <div class="overflow-hidden rounded-lg border border-zinc-200">
                                <div class="grid grid-cols-3 bg-zinc-50 px-3 py-2 text-[10px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                                  <span>Karyawan</span>
                                  <span>Rekening</span>
                                  <span class="text-right">Gaji Pokok</span>
                                </div>
                                <div class="divide-y divide-zinc-200 text-xs">
                                  <div class="grid grid-cols-3 items-center px-3 py-2">
                                    <span class="font-medium text-zinc-950">Budi Santoso</span>
                                    <span class="font-mono text-[11px] text-zinc-500">BCA &bull;&bull;&bull;&bull; 4821</span>
                                    <span class="fintech-number text-right text-zinc-950">Rp 14.000.000</span>
                                  </div>
                                  <div class="grid grid-cols-3 items-center px-3 py-2">
                                    <span class="font-medium text-zinc-950">Nadia Kusuma</span>
                                    <span class="font-mono text-[11px] text-zinc-500">Mandiri &bull;&bull;&bull;&bull; 4412</span>
                                    <span class="fintech-number text-right text-zinc-950">Rp 8.500.000</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          }
                          @case (1) {
                            <div class="space-y-3">
                              <div class="flex items-center justify-between">
                                <p class="text-sm font-medium text-zinc-950">Antrean Verifikasi Reimbursement</p>
                                <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                                  Terverifikasi
                                </span>
                              </div>
                              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div class="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                                  <div class="rounded-md border border-zinc-950 bg-white p-2.5 text-xs">
                                    <p class="font-medium text-zinc-950">Budi Santoso &middot; Transport Klien</p>
                                    <p class="fintech-number mt-0.5 text-emerald-700">Rp 385.000 &bull; Disetujui</p>
                                  </div>
                                  <div class="rounded-md border border-zinc-200 bg-white p-2.5 text-xs">
                                    <p class="font-medium text-zinc-950">Sari Dewi &middot; Perlengkapan Kerja</p>
                                    <p class="fintech-number mt-0.5 text-amber-700">Rp 250.000 &bull; Pending</p>
                                  </div>
                                </div>
                                <div class="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-3 text-xs">
                                  <div>
                                    <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">BUKTI STRUK PRIVAT</p>
                                    <p class="mt-1 font-medium text-zinc-950">struk_grab_20261118.jpg</p>
                                    <p class="mt-0.5 text-[11px] text-zinc-500">Otomatis dikaitkan ke payroll_item saat disetujui.</p>
                                  </div>
                                  <div class="mt-3 flex gap-2">
                                    <span class="flex-1 rounded-md border border-red-200 bg-red-50 py-1 text-center text-[11px] font-medium text-red-700">Tolak</span>
                                    <span class="flex-1 rounded-md bg-emerald-600 py-1 text-center text-[11px] font-medium text-white">Setujui</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          }
                          @case (2) {
                            <div class="space-y-3">
                              <div class="flex items-center justify-between">
                                <p class="text-sm font-medium text-zinc-950">Siklus Gaji Bulanan &mdash; November 2026</p>
                                <span class="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">Draft</span>
                              </div>
                              <div class="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
                                <span class="font-medium text-emerald-700">Kalkulasi Take Home Pay Server RPC</span>
                                <span class="fintech-number font-semibold text-emerald-700">Rp 14.850.000</span>
                              </div>
                              <div class="grid grid-cols-3 gap-2 text-xs">
                                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
                                  <p class="text-[10px] text-zinc-500">GAJI POKOK</p>
                                  <p class="fintech-number mt-0.5 font-medium text-zinc-950">Rp 14.000.000</p>
                                </div>
                                <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                                  <p class="text-[10px] text-emerald-700">REIMBURSEMENT</p>
                                  <p class="fintech-number mt-0.5 font-medium text-emerald-700">+Rp 385.000</p>
                                </div>
                                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
                                  <p class="text-[10px] text-zinc-500">POTONGAN</p>
                                  <p class="fintech-number mt-0.5 font-medium text-red-700">-Rp 1.535.000</p>
                                </div>
                              </div>
                            </div>
                          }
                          @default {
                            <div class="space-y-3">
                              <div class="flex items-center justify-between">
                                <p class="text-sm font-medium text-zinc-950">Transfer Bank &amp; Slip Gaji Terkunci</p>
                                <span class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                                  Lunas &middot; Paid
                                </span>
                              </div>
                              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs">
                                  <p class="text-[10px] font-medium uppercase tracking-[0.06em] text-zinc-500">CSV REKAP TRANSFER</p>
                                  <p class="mt-1 font-medium text-zinc-950">rekap_payroll_nov_2026.csv</p>
                                  <p class="fintech-number mt-1 text-emerald-700">12 karyawan &bull; Rp 151.400.000</p>
                                </div>
                                <div class="rounded-lg border border-zinc-200 bg-white p-3 text-xs">
                                  <p class="text-[10px] font-medium uppercase tracking-[0.06em] text-zinc-500">SLIP DIGITAL KARYAWAN</p>
                                  <p class="mt-1 font-mono text-[11px] text-zinc-700">MNR-202611-0042</p>
                                  <p class="mt-0.5 text-[11px] text-zinc-500">Siap unduh PDF monokrom resmi</p>
                                </div>
                              </div>
                            </div>
                          }
                        }

                        <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                          <span class="text-xs font-medium text-emerald-700">{{ current.windowMetric }}</span>
                          <div class="flex items-center gap-2">
                            <button
                              type="button"
                              mnkBtn="secondary"
                              size="sm"
                              (click)="notifyDemoPreview(current.num)"
                            >
                              Lihat Demo State
                            </button>
                            <a routerLink="/register-company" mnkBtn="primary" size="sm">
                              <span>Coba Sekarang</span>
                              <mnk-icon name="arrow-right" size="xs" />
                            </a>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>

              <!-- Middle 1 Col: Vertical ScrollProgressRail driven smoothly by scroll -->
              <div class="relative hidden flex-col items-center justify-between py-6 lg:order-2 lg:col-span-1 lg:flex lg:h-[380px] lg:py-8">
                <div
                  aria-hidden="true"
                  class="absolute top-10 bottom-10 left-1/2 w-0.5 -translate-x-1/2 overflow-hidden rounded-full bg-zinc-200"
                >
                  <div
                    class="w-full rounded-full bg-emerald-600 transition-[height] duration-150"
                    [style.height.%]="railProgressPct()"
                  ></div>
                </div>
                @for (step of workflowSteps; track step.num; let idx = $index) {
                  <button
                    type="button"
                    (click)="selectWorkflowStep(idx)"
                    [attr.aria-label]="'Langkah ' + step.num"
                    [class]="
                      activeWorkflowIndex() >= idx
                        ? 'border-emerald-200 bg-emerald-600 text-white'
                        : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300'
                    "
                    class="relative z-10 flex h-10 w-10 items-center justify-center rounded-[10px] border text-sm font-medium tabular-nums transition-all duration-200 hover:scale-105"
                  >
                    {{ step.num }}
                  </button>
                }
              </div>

              <!-- Right 5 Cols: Centered Active Card Sliding Deck (Active step always centered vertically) -->
              <div class="relative order-1 lg:order-3 lg:col-span-5 lg:-mx-2 lg:h-[380px] lg:overflow-hidden lg:px-2">
                <div
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-x-0 top-0 z-10 hidden h-10 bg-gradient-to-b from-white to-transparent lg:block"
                ></div>
                <div
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-10 bg-gradient-to-t from-white to-transparent lg:block"
                ></div>

                <div
                  [style.transform]="cardTrackTransform()"
                  class="mnk-parallax-layer flex flex-col gap-3 transition-transform duration-200 ease-out"
                >
                  @for (step of workflowSteps; track step.num; let idx = $index) {
                    <button
                      type="button"
                      (click)="selectWorkflowStep(idx)"
                      [class]="
                        activeWorkflowIndex() === idx
                          ? 'border-emerald-600 bg-white opacity-100'
                          : 'border-zinc-200 bg-zinc-50 opacity-55 hover:bg-zinc-100/80 hover:opacity-90'
                      "
                      class="flex w-full shrink-0 flex-col justify-center rounded-xl border p-4 text-left transition-all duration-200 lg:h-[156px] lg:px-5 lg:py-4"
                    >
                      <p
                        [class]="activeWorkflowIndex() === idx ? 'text-emerald-700' : 'text-zinc-500'"
                        class="text-[11px] font-medium uppercase tracking-[0.06em]"
                      >
                        {{ step.overline }}
                      </p>
                      <p class="mt-1 text-base font-medium text-zinc-950 sm:text-lg">
                        {{ step.title }}
                      </p>
                      <p class="mt-1.5 text-[13px] leading-5 text-zinc-600">
                        {{ step.description }}
                      </p>
                    </button>
                  }
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. Features + iPad Pro Mockup Grid (FigCraft 12030 — interactive smooth accordions + tablet highlight) -->
      <section id="fitur" class="scroll-mt-20 bg-zinc-50 py-16 sm:py-20">
        <div class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div id="keamanan" class="scroll-mt-20 text-center lg:text-left">
            <h2 class="max-w-3xl text-2xl font-medium tracking-[-0.015em] text-zinc-950 sm:text-[32px] sm:leading-[40px]">
              Dirancang untuk ketelitian HR, keuangan, dan kepatuhan audit.
            </h2>
          </div>

          <div class="mt-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <!-- Left 5 Cols: Smooth Animated Accordion Feature Cards (1st open by default) -->
            <div class="space-y-3 lg:col-span-5">
              @for (feat of featureCards; track feat.title; let idx = $index) {
                <article
                  [class]="activeFeatureIndex() === idx ? 'border-emerald-600' : 'border-zinc-200 hover:border-zinc-300'"
                  class="overflow-hidden rounded-xl border bg-white transition-colors duration-200"
                >
                  <button
                    type="button"
                    (click)="toggleFeature(idx)"
                    [attr.aria-expanded]="activeFeatureIndex() === idx"
                    class="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
                  >
                    <span class="flex items-center gap-3">
                      <span
                        [class]="
                          activeFeatureIndex() === idx
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-50 text-emerald-700'
                        "
                        class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-200"
                      >
                        <mnk-icon [name]="feat.icon" size="sm" />
                      </span>
                      <span class="text-[15px] font-medium text-zinc-950">
                        {{ feat.title }}
                      </span>
                    </span>
                    <mnk-icon
                      name="chevron-down"
                      size="sm"
                      [class]="activeFeatureIndex() === idx ? 'rotate-180 text-emerald-700' : 'text-zinc-500'"
                      class="transition-transform duration-200"
                    />
                  </button>

                  <div class="mnk-accordion-grid" [attr.data-open]="activeFeatureIndex() === idx">
                    <div class="mnk-accordion-inner">
                      <div class="border-t border-zinc-100 px-4 pt-3 pb-4 text-sm leading-6 text-zinc-600">
                        {{ feat.description }}
                      </div>
                    </div>
                  </div>
                </article>
              }
            </div>

            <!-- Right 7 Cols: Exported FigCraft iPad Pro Landscape Mockup -->
            <div class="flex flex-col items-center lg:col-span-7">
              <img
                ngSrc="assets/mockups/landing-ipad-dashboard.png"
                alt="Tampilan Analitik Payroll Monerik pada Tablet"
                width="1309"
                height="1005"
                class="mx-auto h-auto w-full max-w-[680px] object-contain transition-transform duration-300 hover:scale-[1.01]"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- 5. Pricing Section (FigCraft 7646 — Starter FREE vs Pro Rp 499.000/bulan) -->
      <section id="harga" class="scroll-mt-20 bg-zinc-50 py-16 sm:py-20">
        <div class="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div class="mx-auto max-w-2xl text-center">
            <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-emerald-700">
              PRICING
            </p>
            <h2 class="mt-2 text-2xl font-medium tracking-[-0.015em] text-zinc-950 sm:text-[36px] sm:leading-[44px]">
              Pilih Paket <span class="text-emerald-700">Terbaik</span> untuk Skala Tim Anda
            </h2>
          </div>

          <div class="mx-auto mt-10 grid max-w-[920px] grid-cols-1 gap-6 md:grid-cols-2">
            <!-- Starter Plan -->
            <article class="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-8 transition-all duration-200 hover:-translate-y-1 hover:border-zinc-300">
              <div>
                <h3 class="text-xl font-medium text-zinc-950">Starter Plan</h3>
                <p class="fintech-number mt-3 text-4xl font-medium leading-[48px] text-zinc-950">
                  FREE
                </p>

                <div class="my-6 h-px bg-zinc-200"></div>

                <p class="text-sm font-medium text-zinc-600">Includes:</p>
                <ul class="mt-4 space-y-3 text-sm text-zinc-600">
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-emerald-600" />
                    <span>Hingga 15 karyawan aktif dalam workspace terisolasi</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-emerald-600" />
                    <span>Siklus payroll otomatis, reimbursement &amp; ekspor CSV bank</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-emerald-600" />
                    <span>Slip gaji digital PDF &amp; Audit Log perubahan gaji</span>
                  </li>
                </ul>
              </div>

              <a
                routerLink="/register-company"
                mnkBtn="primary"
                size="lg"
                [block]="true"
                class="mt-8"
              >
                Mulai Gratis
              </a>
            </article>

            <!-- Pro / Business Plan (FigCraft solid #059669 card — Coming Soon state) -->
            <article class="flex flex-col justify-between rounded-xl border border-emerald-700 bg-emerald-600 p-8 text-white">
              <div>
                <h3 class="text-xl font-medium text-white">Pro / Business Plan</h3>
                <div class="mt-3 flex items-baseline gap-2">
                  <span class="fintech-number text-4xl font-medium leading-[48px] text-white">
                    Rp 499.000
                  </span>
                  <span class="text-sm font-medium text-emerald-100">/ bulan</span>
                </div>

                <div class="my-6 h-px bg-white/30"></div>

                <p class="text-sm font-medium text-emerald-100">Includes:</p>
                <ul class="mt-4 space-y-3 text-sm text-emerald-50">
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-white" />
                    <span>Kuota karyawan tanpa batas (Unlimited)</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-white" />
                    <span>Siklus payroll, reimbursement &amp; CSV transfer bank</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-white" />
                    <span>Analitik beban gaji 6 bulan &amp; proporsi per departemen</span>
                  </li>
                  <li class="flex items-start gap-2.5">
                    <mnk-icon name="check-circle" size="md" class="mt-0.5 text-white" />
                    <span>Prioritas dukungan teknis &amp; kontrol peran HR/Finance</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                class="mt-8 inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-emerald-500 bg-emerald-700 px-5 text-sm font-medium text-white"
              >
                <mnk-icon name="clock" size="sm" />
                <span>Segera Hadir</span>
              </button>
            </article>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class PublicLandingPageComponent implements OnInit {
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly doc = inject(DOCUMENT);
  private readonly workflowSectionRef = viewChild<ElementRef<HTMLElement>>('workflowSection');

  private rafPending = false;
  private reducedMotion = false;

  protected readonly activeFeatureIndex = signal<number | null>(0);
  protected readonly activeWorkflowIndex = signal(0);
  protected readonly workflowProgress = signal(0);
  protected readonly scrollDriven = signal(false);
  protected readonly isDesktop = signal(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  protected readonly isAutoPlaying = signal(false);

  protected readonly previewCards: readonly HeroPreviewCardItem[] = [
    { icon: 'wallet', title: 'Satu tempat untuk semua komponen gaji' },
    { icon: 'building', title: 'Daftar perusahaan kurang dari 2 menit' },
    { icon: 'file-export', title: 'Rekap transfer bank 1 klik' },
    { icon: 'lock', title: 'Audit log yang tidak bisa diubah' },
    { icon: 'file-pdf', title: 'Slip gaji digital di portal karyawan' },
    { icon: 'check-circle', title: 'Reimbursement langsung masuk gaji' },
  ];

  protected readonly previewCardsReversed: readonly HeroPreviewCardItem[] = [
    ...this.previewCards,
  ].reverse();

  protected readonly featureCards: readonly FeatureAccordionItem[] = [
    {
      icon: 'calendar-clock',
      title: 'Siklus Payroll Terstruktur',
      description:
        'Dari draft, tinjau, sampai Paid, setiap siklus gaji bulanan punya alur yang jelas. Take Home Pay dihitung otomatis di server, bukan manual di spreadsheet.',
      badge: 'Draft -> Tinjau -> Paid',
    },
    {
      icon: 'receipt',
      title: 'Reimbursement Anti Klaim Ganda',
      description:
        'Klaim disetujui otomatis masuk ke slip gaji bulan berjalan dan dikaitkan agar tidak pernah dibayar dua kali.',
      badge: 'Auto-link payroll_item_id',
    },
    {
      icon: 'file-export',
      title: 'Rekap Transfer Bank 1 Klik',
      description:
        'Unduh CSV rekap transfer yang siap diproses tim Finance tanpa mengetik ulang nomor rekening karyawan.',
      badge: 'CSV Siap Transfer',
    },
    {
      icon: 'shield',
      title: 'Audit Log Anti-Kecurangan',
      description:
        'Perubahan gaji pokok dan nomor rekening direkam otomatis oleh trigger database lengkap dengan diff Before -> After.',
      badge: 'Append-Only Trigger',
    },
    {
      icon: 'box',
      title: 'Isolasi Data Multi-Tenant',
      description:
        'Data setiap perusahaan dipisahkan di level PostgreSQL menggunakan Supabase Row Level Security.',
      badge: 'RLS 3-Level',
    },
    {
      icon: 'user',
      title: 'Portal Karyawan Mobile-First',
      description:
        'Karyawan cek slip gaji, unduh PDF monokrom, dan ajukan klaim dengan foto struk langsung dari HP.',
      badge: '3 Tab Mobile',
    },
  ];

  protected readonly workflowSteps: readonly WorkflowStepItem[] = [
    {
      num: '01',
      overline: 'LANGKAH 01',
      title: 'Daftarkan perusahaan & susun tim',
      description:
        'Registrasi mandiri kurang dari 2 menit. Lengkapi profil perusahaan, buat departemen, lalu masukkan data karyawan beserta gaji pokok dan rekening banknya.',
      windowMetric: 'Setup < 2 Menit',
    },
    {
      num: '02',
      overline: 'LANGKAH 02',
      title: 'Setujui klaim reimbursement',
      description:
        'Karyawan mengunggah foto struk dari HP. HR memeriksa bukti dan menekan Approve atau Reject. Klaim yang disetujui otomatis menunggu masuk ke payroll.',
      windowMetric: 'Verifikasi Struk Cepat',
    },
    {
      num: '03',
      overline: 'LANGKAH 03',
      title: 'Jalankan siklus gaji bulanan',
      description:
        'Pilih bulan dan tahun, lalu buat siklus gaji. Sistem otomatis menarik gaji pokok serta klaim yang sudah disetujui lalu menghitung Take Home Pay tiap karyawan.',
      windowMetric: 'Server RPC Engine',
    },
    {
      num: '04',
      overline: 'LANGKAH 04',
      title: 'Transfer & terbitkan slip gaji',
      description:
        'Ekspor CSV rekap bank untuk transfer massal. Setelah selesai, tandai Dibayar, dan slip gaji digital langsung muncul di portal tiap karyawan.',
      windowMetric: 'MNR-* Ready to Print',
    },
  ];

  private readonly slideDelta = computed(() => {
    if (!this.scrollDriven() || this.reducedMotion) return 0;
    return this.workflowProgress() * 3 - this.activeWorkflowIndex();
  });

  protected readonly parallaxBgY = computed(() =>
    !this.scrollDriven() || this.reducedMotion
      ? 0
      : Math.round((0.5 - this.workflowProgress()) * 64),
  );

  protected readonly parallaxStageY = computed(() =>
    Math.round(-this.slideDelta() * 20),
  );

  protected readonly parallaxInnerY = computed(() =>
    Math.round(-this.slideDelta() * 36),
  );

  protected readonly cardTrackTransform = computed(() => {
    if (!this.isDesktop()) return 'none';
    const continuousIdx =
      this.scrollDriven() && !this.reducedMotion
        ? this.workflowProgress() * 3
        : this.activeWorkflowIndex();
    // 380px viewport midpoint = 190px; 156px card half = 78px -> centered card top = 112px; pitch = 156 + 12 = 168px
    const y = Math.round(112 - continuousIdx * 168);
    return `translate3d(0, ${y}px, 0)`;
  });

  protected readonly railProgressPct = computed(() => {
    if (this.scrollDriven() && !this.reducedMotion) {
      return Math.round(12 + this.workflowProgress() * 88);
    }
    const idx = this.activeWorkflowIndex();
    return [18, 46, 74, 100][idx] ?? 100;
  });

  ngOnInit(): void {
    if (typeof window === 'undefined') return;
    this.reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
    );

    const rootEl = this.doc?.documentElement;
    if (rootEl && !this.reducedMotion) {
      rootEl.classList.add('mnk-landing-snap');
      this.destroyRef.onDestroy(() => rootEl.classList.remove('mnk-landing-snap'));
    }

    this.syncWorkflowFromScroll();

    const timer = window.setInterval(() => {
      if (this.isAutoPlaying()) {
        this.activeWorkflowIndex.update((cur) => (cur + 1) % this.workflowSteps.length);
      }
    }, 3500);

    this.destroyRef.onDestroy(() => window.clearInterval(timer));
  }

  protected onWindowScroll(): void {
    if (typeof window === 'undefined' || this.rafPending) return;
    this.rafPending = true;
    window.requestAnimationFrame(() => {
      this.rafPending = false;
      this.syncWorkflowFromScroll();
    });
  }

  private syncWorkflowFromScroll(): void {
    const desktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    this.isDesktop.set(desktop);

    if (!desktop || this.reducedMotion) {
      this.scrollDriven.set(false);
      return;
    }

    const el = this.workflowSectionRef()?.nativeElement;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const navOffset = 64;
    const stageHeight = Math.max(1, window.innerHeight - navOffset);
    const totalScrollable = rect.height - stageHeight;
    if (totalScrollable <= 10) {
      this.scrollDriven.set(false);
      return;
    }

    const raw = Math.min(1, Math.max(0, (navOffset - rect.top) / totalScrollable));
    const inActiveRange = rect.top <= navOffset && rect.bottom >= window.innerHeight - 80;

    if (inActiveRange) {
      this.scrollDriven.set(true);
      this.workflowProgress.set(raw);
      const nextIdx = Math.min(3, Math.max(0, Math.round(raw * 3)));
      if (this.activeWorkflowIndex() !== nextIdx) {
        this.activeWorkflowIndex.set(nextIdx);
      }
      if (this.isAutoPlaying()) {
        this.isAutoPlaying.set(false);
      }
    } else if (rect.top > navOffset) {
      this.scrollDriven.set(false);
      this.workflowProgress.set(0);
      if (!this.isAutoPlaying() && this.activeWorkflowIndex() !== 0) {
        this.activeWorkflowIndex.set(0);
      }
    } else {
      this.scrollDriven.set(false);
      this.workflowProgress.set(1);
      if (!this.isAutoPlaying() && this.activeWorkflowIndex() !== 3) {
        this.activeWorkflowIndex.set(3);
      }
    }
  }

  protected toggleFeature(idx: number): void {
    this.activeFeatureIndex.update((cur) => (cur === idx ? null : idx));
  }

  protected selectWorkflowStep(idx: number): void {
    this.isAutoPlaying.set(false);
    this.activeWorkflowIndex.set(idx);
    this.workflowProgress.set(idx / (this.workflowSteps.length - 1));
    this.scrollToWorkflowStep(idx);
  }

  protected prevWorkflowStep(): void {
    const nextIdx =
      (this.activeWorkflowIndex() - 1 + this.workflowSteps.length) % this.workflowSteps.length;
    this.selectWorkflowStep(nextIdx);
  }

  protected nextWorkflowStep(): void {
    const nextIdx = (this.activeWorkflowIndex() + 1) % this.workflowSteps.length;
    this.selectWorkflowStep(nextIdx);
  }

  private scrollToWorkflowStep(idx: number): void {
    if (typeof window === 'undefined' || window.innerWidth < 1024 || this.reducedMotion) {
      return;
    }
    const el = this.workflowSectionRef()?.nativeElement;
    if (!el) return;

    const navOffset = 64;
    const rect = el.getBoundingClientRect();
    const sectionDocTop = window.scrollY + rect.top;
    const totalScrollable = Math.max(0, rect.height - (window.innerHeight - navOffset));
    const targetY =
      sectionDocTop - navOffset + (idx / (this.workflowSteps.length - 1)) * totalScrollable;

    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }

  protected toggleAutoPlay(): void {
    this.isAutoPlaying.update((v) => !v);
  }

  protected notifyDemoPreview(stepNum: string): void {
    this.toastService.info(`Menampilkan pratinjau alur Monerik Langkah ${stepNum}.`);
  }
}
