import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from '../../shared/ui/button/button';
import { IconComponent, MonerikIconName } from '../../shared/ui/icon/icon';
import { ToastService } from '../../shared/ui/toast/toast.service';

interface HeroPreviewCardItem {
  icon: MonerikIconName;
  title: string;
}

interface FeatureCardItem {
  icon: MonerikIconName;
  title: string;
  description: string;
}

interface WorkflowStepItem {
  num: string;
  overline: string;
  title: string;
  description: string;
  previewTitle: string;
  previewSummary: string;
  previewMetric: string;
}

/**
 * Public Landing Page — Layout follows FigCraft Page 07 `Public/Landing/Default - Desktop` (7554)
 * with components from Page 04 (`[mnkBtn]`, `<mnk-icon>`).
 */
@Component({
  selector: 'mnk-landing-page',
  imports: [RouterLink, ButtonDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-16 lg:space-y-20">
      <!-- 1. Hero Section (FigCraft 7571) -->
      <section class="rounded-2xl border border-zinc-200 bg-white px-6 py-10 sm:px-10 sm:py-14 lg:px-12 lg:py-16">
        <div class="mx-auto flex max-w-[872px] flex-col items-center text-center">
          <div class="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <span class="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true"></span>
            <span>Infrastruktur Payroll Multi-Tenant Indonesia</span>
          </div>

          <div class="relative mt-6">
            <h1 class="text-3xl font-medium tracking-tight text-zinc-950 sm:text-5xl sm:leading-[55px]">
              Kelola Gaji Karyawan Anda Lebih Terstruktur Dengan Monerik
            </h1>
          </div>

          <p class="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
            Daftar perusahaan dalam 2 menit, verifikasi klaim reimbursement beserta foto struk, ekspor CSV rekap transfer bank 1 klik, dan terbitkan slip gaji digital dengan isolasi RLS 3-level.
          </p>

          <div class="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a routerLink="/register-company" mnkBtn="primary" size="lg">
              <span>Daftarkan Perusahaan</span>
            </a>
            <a routerLink="/login" mnkBtn="secondary" size="lg">
              <span>Masuk ke Workspace</span>
            </a>
          </div>

          <!-- Brand Wordmark Rhythm & Live Metrics Strip -->
          <div class="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 border-t border-zinc-200 pt-6 text-sm font-bold tracking-tight text-zinc-300">
            <span class="text-zinc-950">Monerik</span>
            <span>Payroll Cycle</span>
            <span>Reimbursement</span>
            <span>CSV Bank Export</span>
            <span>Audit Log</span>
          </div>
        </div>
      </section>

      <!-- 2. Problem vs Solution Section (FigCraft 7597 + 6 HeroPreviewCards 26px radius) -->
      <section
        id="masalah"
        class="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-10"
      >
        <div class="mx-auto max-w-2xl text-center">
          <h2 class="text-2xl font-medium tracking-tight text-zinc-950 sm:text-3xl sm:leading-[40px]">
            Payroll Rapi dalam 15 Menit
          </h2>
          <p class="mt-2 text-base leading-7 text-zinc-600">
            Hitung gaji dan kirim slip otomatis dengan Monerik, tanpa rumus Excel yang rawan salah salin.
          </p>
        </div>

        <div class="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (card of previewCards; track card.title) {
            <article class="flex flex-col justify-between gap-6 rounded-[24px] border border-zinc-200 bg-white p-6 shadow-[var(--shadow-sm)]">
              <div class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <mnk-icon [name]="card.icon" size="md" />
              </div>
              <h3 class="text-lg font-semibold leading-[26px] text-zinc-950">
                {{ card.title }}
              </h3>
            </article>
          }
        </div>
      </section>

      <!-- 3. Features + Tablet Mockup Grid (FigCraft 12030) -->
      <section id="fitur" class="space-y-8 scroll-mt-20">
        <div id="keamanan" class="scroll-mt-20">
          <p class="text-xs font-semibold uppercase tracking-[0.06em] text-emerald-700">
            KAPABILITAS PRODUK &amp; KEAMANAN RLS
          </p>
          <h2 class="mt-2 max-w-3xl text-2xl font-medium tracking-tight text-zinc-950 sm:text-[31px] sm:leading-9">
            Dirancang untuk ketelitian HR, keuangan, dan kepatuhan audit.
          </h2>
        </div>

        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <!-- 6 Feature Cards -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            @for (feat of featureCards; track feat.title) {
              <article class="rounded-xl border border-zinc-200 bg-white p-5">
                <div class="flex items-start gap-3">
                  <div class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <mnk-icon [name]="feat.icon" size="sm" />
                  </div>
                  <div>
                    <h3 class="text-base font-medium text-zinc-950">
                      {{ feat.title }}
                    </h3>
                    <p class="mt-1 text-sm leading-5 text-zinc-600">
                      {{ feat.description }}
                    </p>
                  </div>
                </div>
              </article>
            }
          </div>

          <!-- Tablet Device Preview Frame (FigCraft Mockup/Apple/iPadProLandscape) -->
          <div class="rounded-[24px] border border-zinc-800 bg-zinc-950 p-3 shadow-[var(--shadow-md)] lg:col-span-5">
            <div class="overflow-hidden rounded-[12px] border border-zinc-800 bg-white">
              <div class="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-2.5">
                <span class="text-xs font-medium text-zinc-950">PT Kreasi Nusantara Digital</span>
                <span class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-medium text-white">
                  <mnk-icon name="check-circle" size="xs" />
                  <span>Paid</span>
                </span>
              </div>
              <div class="space-y-3 p-4">
                <div class="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
                  <p class="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500">
                    TOTAL TAKE-HOME PAY &bull; NOV 2026
                  </p>
                  <p class="mt-1 font-mono tabular-nums text-2xl font-semibold text-zinc-950">
                    Rp 151.400.000
                  </p>
                  <p class="mt-1 text-xs text-zinc-600">
                    12 karyawan &bull; BCA <span class="font-mono tabular-nums">&bull;&bull;&bull;&bull; 4821</span>
                  </p>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div class="rounded-lg border border-zinc-200 bg-white p-3">
                    <p class="text-[11px] font-medium uppercase text-zinc-500">Referensi Slip</p>
                    <p class="mt-1 font-mono tabular-nums text-xs font-medium text-zinc-950">
                      MNR-202611-0042
                    </p>
                  </div>
                  <div class="rounded-lg border border-zinc-200 bg-white p-3">
                    <p class="text-[11px] font-medium uppercase text-zinc-500">Isolasi RLS</p>
                    <p class="mt-1 text-xs font-medium text-emerald-700">
                      Tenant &amp; Role Terverifikasi
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. Workflow 4 Langkah + Progress Rail + Sticky Mockup Stage (FigCraft 7630) -->
      <section class="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-10">
        <div class="max-w-2xl">
          <p class="text-xs font-semibold uppercase tracking-[0.06em] text-emerald-700">
            ALUR KERJA TERSTRUKTUR
          </p>
          <h2 class="mt-2 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
            Alur Penggajian Rapi dalam 4 Langkah
          </h2>
        </div>

        <div class="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <!-- Left: 4 Interactive Step Cards -->
          <div class="space-y-3 lg:col-span-5">
            @for (step of workflowSteps; track step.num; let idx = $index) {
              <button
                type="button"
                (click)="activeWorkflowIndex.set(idx)"
                [class]="
                  activeWorkflowIndex() === idx
                    ? 'border-emerald-600 bg-white shadow-[var(--shadow-sm)]'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100/80'
                "
                class="w-full rounded-[14px] border p-5 text-left transition-colors"
              >
                <p
                  [class]="activeWorkflowIndex() === idx ? 'text-emerald-700' : 'text-zinc-500'"
                  class="text-[11px] font-medium uppercase tracking-[0.06em]"
                >
                  {{ step.overline }}
                </p>
                <p
                  [class]="activeWorkflowIndex() === idx ? 'text-zinc-950 font-semibold' : 'text-zinc-700 font-medium'"
                  class="mt-1 text-base sm:text-lg"
                >
                  {{ step.title }}
                </p>
                <p class="mt-1.5 text-[13px] leading-5 text-zinc-600">
                  {{ step.description }}
                </p>
              </button>
            }
          </div>

          <!-- Middle: ScrollProgressRail (FigCraft 12374) -->
          <div class="hidden flex-col items-center justify-between gap-12 py-6 lg:col-span-1 lg:flex">
            @for (step of workflowSteps; track step.num; let idx = $index) {
              <button
                type="button"
                (click)="activeWorkflowIndex.set(idx)"
                [attr.aria-label]="'Langkah ' + step.num"
                [class]="
                  activeWorkflowIndex() === idx
                    ? 'border-emerald-200 bg-emerald-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300'
                "
                class="flex h-10 w-10 items-center justify-center rounded-[10px] border text-sm font-bold tabular-nums transition-colors"
              >
                {{ step.num }}
              </button>
            }
          </div>

          <!-- Right: StickyMockupStage (FigCraft 12385) -->
          <div class="rounded-[20px] border border-zinc-200 bg-zinc-100 p-5 lg:col-span-6">
            @if (workflowSteps[activeWorkflowIndex()]; as current) {
              <div class="flex items-center justify-between gap-4">
                <p class="text-[13px] font-semibold text-zinc-700">
                  Langkah {{ current.num }} &mdash; {{ current.title }}
                </p>
                <span class="font-mono text-[13px] font-bold text-emerald-700 tabular-nums">
                  {{ current.num }} / 04
                </span>
              </div>

              <div class="mt-3 flex items-center gap-1.5">
                @for (step of workflowSteps; track step.num; let idx = $index) {
                  <span
                    [class]="
                      activeWorkflowIndex() === idx
                        ? 'w-8 bg-emerald-600'
                        : 'w-3 bg-zinc-300'
                    "
                    class="h-1.5 rounded-full transition-all"
                  ></span>
                }
              </div>

              <div class="mt-4 overflow-hidden rounded-[14px] border border-zinc-200 bg-white shadow-[var(--shadow-sm)]">
                <div class="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-3">
                  <span class="text-xs font-medium text-zinc-700">app.monerik.id</span>
                  <span class="font-mono text-[11px] font-medium text-emerald-700">
                    {{ current.previewMetric }}
                  </span>
                </div>
                <div class="space-y-4 p-5">
                  <h3 class="text-lg font-semibold text-zinc-950">
                    {{ current.previewTitle }}
                  </h3>
                  <p class="text-sm leading-6 text-zinc-600">
                    {{ current.previewSummary }}
                  </p>
                  <div class="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-4">
                    <a routerLink="/register-company" mnkBtn="primary" size="md">
                      <span>Coba Langkah Ini</span>
                      <mnk-icon name="arrow-right" size="sm" />
                    </a>
                    <button
                      type="button"
                      mnkBtn="secondary"
                      size="md"
                      (click)="notifyDemoPreview(current.num)"
                    >
                      Lihat Demo State
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 5. Pricing Section (FigCraft 7646 — Starter FREE vs Pro Rp 499.000/bulan) -->
      <section id="harga" class="space-y-8 scroll-mt-20">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-bold uppercase tracking-[0.06em] text-emerald-700">
            PRICING
          </p>
          <h2 class="mt-2 text-2xl font-bold tracking-tight text-zinc-950 sm:text-4xl">
            Pilih Paket Terbaik untuk Skala Tim Anda
          </h2>
        </div>

        <div class="mx-auto grid max-w-[920px] grid-cols-1 gap-6 md:grid-cols-2">
          <!-- Starter Plan -->
          <article class="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-8 shadow-[var(--shadow-sm)]">
            <div>
              <h3 class="text-xl font-bold text-zinc-950">Starter Plan</h3>
              <p class="mt-3 text-[42px] font-bold leading-[50px] text-zinc-950">FREE</p>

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

          <!-- Pro / Business Plan (FigCraft solid #059669 card) -->
          <article class="flex flex-col justify-between rounded-xl border border-emerald-700 bg-emerald-600 p-8 text-white shadow-[var(--shadow-md)]">
            <div>
              <h3 class="text-xl font-bold text-white">Pro / Business Plan</h3>
              <div class="mt-3 flex items-baseline gap-2">
                <span class="font-mono tabular-nums text-4xl font-bold leading-[48px] text-white">
                  Rp 499.000
                </span>
                <span class="text-[15px] font-medium text-emerald-100">/ bulan</span>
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

            <a
              routerLink="/register-company"
              mnkBtn="secondary"
              size="lg"
              [block]="true"
              class="mt-8 border-white text-zinc-950 hover:bg-zinc-100"
            >
              Pilih Pro / Business
            </a>
          </article>
        </div>
      </section>
    </div>
  `,
})
export class PublicLandingPageComponent {
  private readonly toastService = inject(ToastService);
  protected readonly activeWorkflowIndex = signal(0);

  protected readonly previewCards: readonly HeroPreviewCardItem[] = [
    { icon: 'wallet', title: 'Satu tempat untuk semua komponen gaji' },
    { icon: 'history', title: 'Audit log yang tidak bisa diubah' },
    { icon: 'building', title: 'Daftar perusahaan kurang dari 2 menit' },
    { icon: 'file-export', title: 'Rekap transfer bank 1 klik' },
    { icon: 'file-pdf', title: 'Slip gaji digital di portal karyawan' },
    { icon: 'receipt', title: 'Reimbursement langsung masuk gaji' },
  ];

  protected readonly featureCards: readonly FeatureCardItem[] = [
    {
      icon: 'calendar-clock',
      title: 'Siklus Payroll Terstruktur',
      description:
        'Dari draft, tinjau, sampai Paid, setiap siklus gaji bulanan punya alur yang jelas dan terkunci permanen.',
    },
    {
      icon: 'receipt',
      title: 'Reimbursement Anti-Klaim Ganda',
      description:
        'Klaim disetujui otomatis masuk ke slip gaji bulan berjalan dan dikaitkan agar tidak pernah dibayar dua kali.',
    },
    {
      icon: 'file-export',
      title: 'Rekap Transfer Bank 1 Klik',
      description:
        'Unduh CSV rekap transfer yang siap diproses tim Finance tanpa mengetik ulang nomor rekening karyawan.',
    },
    {
      icon: 'history',
      title: 'Audit Log Anti-Kecurangan',
      description:
        'Perubahan gaji pokok dan nomor rekening direkam otomatis oleh trigger database lengkap dengan diff Before → After.',
    },
    {
      icon: 'shield',
      title: 'Isolasi Data Multi-Tenant',
      description:
        'Data setiap perusahaan dipisahkan di level PostgreSQL menggunakan Supabase Row Level Security.',
    },
    {
      icon: 'user',
      title: 'Portal Karyawan Mobile-First',
      description:
        'Karyawan cek slip gaji, unduh PDF monokrom, dan ajukan klaim dengan foto struk langsung dari HP.',
    },
  ];

  protected readonly workflowSteps: readonly WorkflowStepItem[] = [
    {
      num: '01',
      overline: 'LANGKAH 01',
      title: 'Daftarkan perusahaan & susun tim',
      description:
        'Registrasi mandiri kurang dari 2 menit. Lengkapi profil perusahaan, buat departemen, lalu tambahkan karyawan dan rekening.',
      previewTitle: 'Onboarding Workspace & Data Karyawan',
      previewSummary:
        'RPC register_company otomatis membentuk perusahaan, profil Company Admin, dan mengaktifkan isolasi tenant sejak menit pertama.',
      previewMetric: 'Setup < 2 Menit',
    },
    {
      num: '02',
      overline: 'LANGKAH 02',
      title: 'Setujui klaim reimbursement',
      description:
        'Karyawan mengunggah foto struk dari HP. HR memeriksa bukti via Signed URL privat dan menekan Setujui atau Tolak.',
      previewTitle: 'Verifikasi Klaim Berbasis Bucket Privat',
      previewSummary:
        'Setiap klaim yang disetujui otomatis siap ditarik ke siklus payroll berikutnya dan ditandai paid saat gajian selesai.',
      previewMetric: 'Signed URL 15 Menit',
    },
    {
      num: '03',
      overline: 'LANGKAH 03',
      title: 'Jalankan siklus gaji bulanan',
      description:
        'Pilih bulan dan tahun, lalu buat siklus gaji. Sistem otomatis menarik gaji pokok dan klaim approved lewat server RPC.',
      previewTitle: 'Kalkulasi Take-Home Pay di Server Supabase',
      previewSummary:
        'RPC generate_payroll_run menjaga konsistensi gaji pokok, tunjangan, lembur, potongan tetap, serta reimbursement tanpa celah klien.',
      previewMetric: 'Server RPC Engine',
    },
    {
      num: '04',
      overline: 'LANGKAH 04',
      title: 'Transfer & terbitkan slip gaji',
      description:
        'Ekspor CSV rekap bank untuk transfer massal. Setelah selesai, tandai Dibayar agar slip gaji PDF langsung terbit.',
      previewTitle: 'Kunci Siklus Paid & Terbitkan Slip Digital',
      previewSummary:
        'RPC mark_payroll_paid mengunci status siklus secara permanen, menautkan klaim reimbursement, dan menerbitkan slip di portal karyawan.',
      previewMetric: 'MNR-* Ready to Print',
    },
  ];

  protected notifyDemoPreview(stepNum: string): void {
    this.toastService.info(`Menampilkan pratinjau alur Monerik Langkah ${stepNum}.`);
  }
}
