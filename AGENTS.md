You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` in `@Component` decorator
- Prefer inline templates for small components
- Prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Use the `inject()` function instead of constructor injection

# Project Rules: Monerik App (Modern Precision Fintech)

> Baca `docs/README.md` sebelum mengubah apa pun (acuan produk, DB, routing, daftar periksa, roadmap).
> Pembagian otoritas: **Figcraft = sumber kebenaran DESAIN/UI**. **Database Supabase = sumber kebenaran DATA** (nama tabel, kolom, RPC).

## 1. Figcraft Design Synchronization (Primary Source of Truth)
- **WAJIB mengikuti desain di Figcraft** (`monerik-design-system.figcraft`). Jangan membuat tampilan sendiri atau "mirip".
- **ALWAYS check Figcraft first**: Before building or updating any UI page, layout, or component, inspect the connected Figcraft design tokens, frames, spacing, and visual hierarchy.
- **Follow Figcraft fidelity**: Match the exact layout structure, copywriting, color tokens, and component states defined in Figcraft while adhering to the technical rules below.
- Acuan layar: halaman Figcraft `07 Screens - Public`, `08 - Company Admin`, `09 - Employee Portal`, `10 - Superadmin`; komponen di `04 Components` & `05 Patterns`; shell di `06 Layouts`; token di Variables; spesifikasi dev di `12 Ready for Dev`. Halaman `13 Archive` adalah backup lama — **jangan dipakai**.
- Jika kode yang sudah ada berbeda dari Figcraft, **perbaiki kode agar sesuai Figcraft**. Jika Figcraft bertentangan dengan aturan teknis/keamanan di bawah, aturan di bawah menang dan laporkan perbedaannya.
- Pengecualian: nama data di handoff Figcraft (`tenant_id`, `register_tenant`, `mark_paid`, `payslips`) **diabaikan**; pakai nama dari database (lihat bagian 6).

## 2. Tech Stack & Architecture
- Framework: Angular (Standalone Components, Angular Signals, control flow `@if` / `@switch` / `@for`).
- Styling: Tailwind CSS v4 (`@import "tailwindcss";` & `@theme` in `src/styles.css`).
- Backend/Data: Supabase.
- Ikon: pakai komponen `<mnk-icon>` (`src/app/shared/ui/icon/`). Nama ikon mengikuti pemetaan semantik Figcraft `12 Ready for Dev` (pi-*). **Jangan install `@openng/icons`** dan jangan pakai emoji/Unicode sebagai ikon.

## 3. Typography & Color Tokens
- Primary Sans Font: `Hanken Grotesk` (`font-sans`) — judul, UI, dan **semua angka** (dengan `tabular-nums`).
- Monospace Font: `IBM Plex Mono` (`font-mono`) — **khusus nomor rekening**.
- Bobot: Medium/Regular. **Tanpa Bold**; SemiBold hanya untuk Take Home Pay.
- Skala teks mengikuti Text Styles Figcraft (Display 40/48, H1 32/40, H2 24/32, H3 20/28, H4 18/26, Body 16/14/13, Caption 12, Overline 11 uppercase, KPI 36/44).
- Color Tokens (sync exact hex values with Figcraft; Figcraft Variables menang jika berbeda):
  - Canvas background: `#fafafa` (`bg-fintech-canvas` / `zinc-50`)
  - Surface / Card: `#ffffff` (`bg-fintech-surface`)
  - Border: `#e4e4e7` (`border-fintech-border` / `border-zinc-200`)
  - Primary Ink: `#09090b` (`text-fintech-ink` / `zinc-950`)
  - Muted Text: `#71717a` (`text-fintech-muted` / `zinc-500`)
  - Primary Accent (ikon, fill, grafik): `#059669` (`bg-fintech-accent` / `emerald-600`)
  - Teks hijau & link (lolos WCAG AA): `#047857` (`text-emerald-700`) — **jangan** pakai emerald-600 untuk teks kecil
  - Warning: `amber-700` di atas `amber-50` · Danger/Error: `#dc2626` (`text-fintech-danger` / `red-600`) untuk ikon/fill; teks pakai `red-700` di atas `red-50`
- Jangan hardcode warna/font/spacing; pakai token (`@theme`/CSS variable). Mode: **light only** untuk MVP.

## 4. Strict Visual Rules
- **Spacing Grid**: Strictly use multiples of 4px / 8px (`p-4`, `p-6`, `gap-4`, `gap-6`, `space-y-4`).
- **Borders & Elevation**: Use crisp 1px borders (`border border-zinc-200`). **NEVER** use purple-blue gradients or heavy drop shadows (`shadow-lg`, `shadow-xl`, `shadow-2xl` are forbidden).
- **Radius**: `rounded-lg` (8px) untuk tombol/input, `rounded-xl` (12px) untuk kartu/modal. Fokus: ring 2px.
- **Numeric Precision**: **ALWAYS** apply `tabular-nums` (or `.fintech-number`) to all Rupiah amounts (e.g., `Rp 12.500.000`), right-aligned di tabel. Nomor rekening masked (e.g., `•••• 4821`) memakai `font-mono tabular-nums`.
- Shell: `PublicLayout`, `AppShellLayout` (sidebar 240px, topbar 64px), `EmployeePortalLayout` (mobile-first 375px, maks. 3 tab, tap target ≥44px).
- Dilarang: ilustrasi 3D generik, glassmorphism, mengubah/menggambar ulang Logo Monerik.

## 5. Mandatory 4 Screen States & Shared UI Components
Every data-driven page or view MUST implement and reuse the shared UI utilities in `src/app/shared/ui/` following the Figcraft aesthetic:
1. **Loading Skeleton**: Animated placeholder matching Figcraft layout proportions while fetching data from Supabase.
2. **Empty State + CTA**: Clean message explaining no data exists yet + primary action button (CTA).
3. **Error State + Retry ("Coba Lagi")**: Clear error banner/card with a retry button triggering re-fetch.
4. **Toast Feedback**: Global toast notification service + component for instant success/error action feedback.

Aksi destruktif (Mark Paid, Suspend, Hapus) wajib lewat modal konfirmasi seperti di Figcraft.

## 6. Aturan Keras Data & Keamanan (JANGAN DIUBAH)
1. **Jangan ubah logika bisnis di frontend.** Daftar perusahaan, hitung gaji, kunci reimbursement, status paid → hanya lewat RPC: `register_company`, `generate_payroll_run`, `mark_payroll_paid`.
2. **Nama persis seperti DB:** `company_id`, `companies`, `payroll_items`, `payroll_runs`, `base_salary`, `net_salary`, dst. (Bukan `tenant_id`/`payslips`.)
3. **Jangan matikan RLS.** Tabel baru wajib punya `company_id` + RLS aktif. Jangan hapus `ON DELETE RESTRICT` di `payroll_items`. Jangan beri policy UPDATE/DELETE pada `audit_logs`.
4. **Rahasia:** frontend hanya `SUPABASE_URL` + `SUPABASE_ANON_KEY`. Jangan pernah menaruh `service_role` key/password DB di kode, env frontend, atau commit. Repo harus Private.
5. **Perubahan DB** = file SQL baru berurutan di `supabase/migrations/` (jangan edit file lama).
6. **Logo Monerik tidak boleh diubah/digambar ulang.**
7. Format data: Rupiah `Rp 12.500.000`, tanggal `24 Nov 2026`, rekening `•••• 4821`, no. slip `MNR-202611-0042`.
8. Slide/presentasi **tidak boleh menampilkan kode sumber atau kredensial**.

## 7. Cara Kerja
- Sebelum menulis kode: sebut tabel/RPC terkait, rute yang disentuh, dan frame Figcraft yang diikuti.
- Setelah perubahan: jalankan test & build; jika menyentuh RLS/RPC, uji lintas-tenant.
- Jika file ini bertentangan dengan `docs/README.md`: untuk **visual** ikuti Figcraft, untuk **data/keamanan** ikuti bagian 6 & README. Perbarui keduanya.
- Setelah menyelesaikan tugas bermakna, perbarui bagian "Posisi Proyek" di `docs/README.md`. Status saat ini: **Fase 7 — audit, deploy, live test, slide**.