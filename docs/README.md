# MONERIK — Project Documentation

> Smart Multi-Tenant Payroll & Payslip SaaS untuk UMKM/startup Indonesia (10–100 karyawan).
> Dokumen ini = **satu-satunya acuan** proyek. Jika ada konflik dengan file lain (handbook, Figma, chat), **bagian 9 menentukan pemenangnya**.

**Versi dokumen:** 2.2 · **Diperbarui:** 29 Nov 2026 · **Sumber:** Master Handbook, Kerangka Slide, Figma `monerik-design-system` v2.3.0, riwayat chat (SQL Supabase Fase 2).

---

## 0. Posisi Proyek Sekarang

**Fase 7 (Audit, Penyelarasan UI Figcraft, Live Testing, Slide) — tahap akhir.** Sinkronisasi desain UI terhadap Figcraft (`Hanken Grotesk`, `IBM Plex Mono`, `.fintech-number`, layout shell, landing page dengan aset mockup Figcraft, halaman Auth/Admin/Employee/Superadmin) telah diterapkan di sisi frontend tanpa mengubah backend/RPC/RLS Supabase; verifikasi 78 unit test & build produksi berjalan.

| Fase | Isi | Status |
|---|---|---|
| 1 | Validasi, Lean Canvas, PRD, kerangka slide | ✅ Selesai |
| 2 | Database Supabase (8 tabel, RLS, trigger, 3 RPC, storage) | ✅ Selesai |
| 3 | Design System Figma | ✅ Selesai, **tidak diikuti penuh di kode** (prioritas fungsi) |
| 4 | Setup Angular + Tailwind + Supabase + GitHub | ✅ Selesai |
| 5 | Auth, guard, layout, onboarding, karyawan, superadmin | ✅ Selesai |
| 6 | Payroll, CSV, analitik, reimbursement, audit log, 52 unit test | ✅ Selesai |
| **7** | **Push GitHub privat → deploy → live test → screenshot → slide** | 🟡 **Sedang berjalan** |
| 7A | **Audit pasca-build (BARU):** cocokkan kode/DB dengan §9 sebelum deploy publik | 🔴 Disarankan sebelum push/deploy |

**Implikasi:** Bagian 9 bukan lagi "to-do desain", melainkan **daftar periksa**: untuk tiap butir, cek apakah kode/DB Anda sudah menanganinya. Butir keamanan (§9-G, §9-I) tetap relevan karena sebelum deploy publik; 52 unit test belum tentu menguji RLS.

---|---|---|---|
| 1 | Validasi, Lean Canvas, PRD, kerangka 8 slide | ✅ Selesai | PRD & slide outline ada |
| 2 | Database Supabase (8 tabel, RLS, trigger, 3 RPC, storage) | ✅ Selesai | SQL dijalankan (chat hal. 12–19) |
| 3 | Design System + semua layar + prototype + handoff | ✅ Selesai (sisa bersih-bersih, §9-K) | Figma v2.3.0, 14 halaman |
| **3B** | **Sinkronisasi DB ↔ Desain (BARU, wajib)** | 🔴 **Belum — kamu di sini** | §9: desain meminta hal yang belum ada di DB |
| 4 | Setup Angular + Tailwind + Supabase + GitHub | ⬜ Belum terkonfirmasi | Tidak ada bukti repo di file yang dikirim |
| 5–7 | Auth/Guards/Layout → Payroll/Analitik → Deploy & Slide | ⬜ Belum mulai | — |

**Kenapa terasa berantakan:** Fase 2 (DB) dan Fase 3 (Figma) dikerjakan terpisah, lalu Figma tumbuh melebihi DB (fitur, kolom, rute, nama). Coding sekarang akan memantulkan kekacauan itu. Selesaikan **Fase 3B dulu** (±1 hari).

---

## 1. Produk

**Masalah → solusi**

| Masalah | Solusi Monerik |
|---|---|
| Gaji tersebar di banyak Excel, salah hitung | Take Home Pay dihitung di server (RPC) |
| Owner buta tren biaya, data rawan dimanipulasi | Analitik beban per divisi + Audit Log append-only |
| Finance ketik ulang rekening, HR kirim slip manual | Export CSV rekap bank 1 klik + slip otomatis terbit saat *Paid* |
| Data sensitif bocor antar karyawan/perusahaan | Multi-tenant RLS 3 level |

**Fitur inti:** self-service onboarding (<2 menit) · reimbursement terintegrasi (anti-klaim ganda) · payroll run draft→paid · export CSV bank · slip gaji digital (cetak/PDF, no. ref unik) · audit log · panel superadmin (aktif/suspend, paket).

**Paket SaaS (keputusan §9-D):** Starter (maks. 15 karyawan) · Pro (tanpa batas).

---

## 2. Peran & Hak Akses

| Peran (`profiles.role`) | Device | Bisa | Tidak bisa |
|---|---|---|---|
| `visitor` (tanpa akun) | Semua | Lihat landing, daftar perusahaan | — |
| `superadmin` | Desktop | Lihat semua tenant, ubah paket, Active/Suspend, metrik global | Melihat/mengubah gaji, slip, klaim tenant |
| `company_admin` | Desktop-first | Karyawan, divisi, profil perusahaan, approve klaim, payroll, CSV, audit log | Menyentuh data tenant lain; mengubah/menghapus audit log |
| `employee` | **Mobile-first** | Slip pribadi (paid), ajukan klaim + foto struk, lihat profil & rekening (read-only) | Melihat data karyawan lain |

---

## 3. Tech Stack

| Lapisan | Pilihan |
|---|---|
| Frontend | Angular (standalone components + functional route guards) |
| Styling | Tailwind CSS, token dari Figma |
| Backend | Supabase: PostgreSQL, Auth, RLS, Storage, (Edge Function — lihat §9-A) |
| Ikon | `@openng/icons` (`pi-*`, MIT; sudah dicek ada di npm) |
| Font | **Hanken Grotesk** (UI, angka `tabular-nums`) + **IBM Plex Mono** (khusus no. rekening) |
| Grafik | Belum diputuskan → rekomendasi Chart.js (`ng2-charts`) |
| Cetak slip | `window.print()` + print CSS monokrom (= "Save as PDF") |
| Hosting | Vercel/Netlify dari GitHub **Private** repo |

### Struktur folder yang disarankan
```
monerik/
├─ src/app/
│  ├─ core/        # supabase.client.ts, auth.service.ts, guards/, interceptors
│  ├─ shared/      # ui/ (mnk-button, mnk-status-chip, ...), pipes (rupiah, maskRek)
│  ├─ layouts/     # public-layout, app-shell-layout, employee-portal-layout
│  └─ features/    # public/, admin/, employee/, superadmin/
├─ supabase/migrations/   # semua SQL berurutan: 0001_init.sql, 0002_...
├─ docs/           # README.md ini, PRD_Monerik.md, slide outline
└─ .env.example    # hanya SUPABASE_URL & SUPABASE_ANON_KEY (nilai kosong)
```

---

## 4. Alur Kerja

**A. Onboarding** — Landing `/` → `/register-company` → `auth.signUp()` → RPC `register_company` → tenant baru (`active`), user jadi `company_admin` → `/admin/dashboard` (dengan *Onboarding Checklist* 4 langkah). ⚠ Lihat §9-B (konflik verifikasi email).

**B. Reimbursement (anti-klaim ganda)**
1. Employee unggah struk ke `receipts/{company_id}/…` + kirim klaim → `pending`
2. Admin buka `/admin/reimbursements` → Approve (`approved`) / Reject (alasan wajib)
3. `generate_payroll_run` menarik semua klaim `approved` dengan `payroll_item_id IS NULL`, menjumlahkan ke slip, dan mengikatnya
4. `mark_payroll_paid` → klaim terkait jadi `paid` (tak bisa dibayar dua kali)

**C. Payroll & slip** — `/admin/payroll` → pilih bulan/tahun → RPC `generate_payroll_run` (draft + snapshot gaji & rekening) → tinjau/penyesuaian → **Export CSV Bank** → **Tandai Dibayar** (RPC `mark_payroll_paid`: status paid, klaim terkunci, tercatat di audit, slip muncul di portal karyawan).

**D. Audit log** — Trigger `trg_audit_employee_payroll` merekam perubahan `base_salary` / `bank_account_number` (before, after, actor, waktu). `mark_payroll_paid` juga menulis log. Tabel hanya punya policy `SELECT`.

**E. Superadmin** — `/superadmin/dashboard` (metrik global) → `/superadmin/tenants` → ubah paket / Suspend. Tenant suspended diarahkan ke `/account-suspended`.

---

## 5. Database (Supabase) — kondisi **saat ini**

Relasi: `companies` 1─N `profiles`, `departments`, `employees`, `payroll_runs` (1─N `payroll_items` 1─N `reimbursements`), `audit_logs`.

| Tabel | Kolom penting |
|---|---|
| `companies` | `id`, `name`, `industry`, `plan` (starter/pro/enterprise), `status` (active/suspended), `max_employees` (default 25) |
| `profiles` | `id`→auth.users, `company_id`, `full_name`, `email`, `role` |
| `departments` | `company_id`, `name` |
| `employees` | `company_id`, `profile_id` (UNIQUE), `department_id`, `employee_code`, `full_name`, `job_title`, `base_salary`, `bank_name`, `bank_account_number`, `bank_account_holder`, `status` (active/inactive), `joined_at` |
| `payroll_runs` | `period_month`, `period_year`, `status` (draft/paid), `total_disbursed`, `paid_at`, `created_by` — UNIQUE(company, bulan, tahun) |
| `payroll_items` | `payroll_run_id`, `employee_id` (ON DELETE **RESTRICT**), `base_salary`, `allowances`, `reimbursement_total`, `deductions`, `net_salary`, `snapshot_bank_name`, `snapshot_bank_account` |
| `reimbursements` | `employee_id`, `title`, `category`, `amount`, `receipt_url`, `status` (pending/approved/rejected/paid), `reviewed_by`, `payroll_item_id` |
| `audit_logs` | `actor_id`, `action`, `table_name`, `record_id`, `old_data`, `new_data` (JSONB) |

- Rupiah = `BIGINT` (tanpa desimal).
- **RLS aktif di 8 tabel** via `get_my_company_id()` & `get_my_role()` (SECURITY DEFINER).
- **RPC:** `register_company(p_company_name, p_industry, p_full_name)` · `generate_payroll_run(p_month, p_year)` · `mark_payroll_paid(p_run_id)`.
- **Storage:** bucket `receipts` (private), path `company_id/nama_file`; policy INSERT & SELECT per folder perusahaan.

---

## 6. Routing & Guard (versi final = handbook + Figma)

Guard pelindung UX; **keamanan sebenarnya = RLS**.

| URL | Layout | Guard | Fokus | Data |
|---|---|---|---|---|
| `/` | Public | — | Landing (masalah vs solusi, alur 3 langkah, harga) | — |
| `/login` | Public | guest | Login terpadu → redirect per role | `auth.signIn`, `profiles` |
| `/register-company` | Public | guest | Daftar perusahaan | `auth.signUp` + `register_company` |
| `/forgot-password`, `/verify-email` | Public | guest | Pemulihan & verifikasi | Supabase Auth |
| `/account-suspended` | Public | auth | Halaman blokir tenant suspended | status `companies` |
| `/admin/dashboard` | AppShell | company_admin | KPI, tren 6 bln, beban per divisi, klaim pending, checklist | RPC/query agregat (§9-F) |
| `/admin/employees` | AppShell | company_admin | CRUD karyawan (drawer), divisi | `employees`, `departments` |
| `/admin/payroll` | AppShell | company_admin | Stepper, tabel, CSV, Mark Paid | `payroll_runs/items`, RPC |
| `/admin/reimbursements` | AppShell | company_admin | Receipt viewer, Approve/Reject | `reimbursements`, Storage |
| `/admin/audit-logs` | AppShell | company_admin | Tabel read-only Before→After | `audit_logs` |
| `/admin/settings` ★ | AppShell | company_admin | Profil perusahaan (kop slip) & departemen | `companies`, `departments` |
| `/employee/payslips` | Employee | employee | Riwayat, detail, cetak/PDF | `payroll_items` |
| `/employee/reimbursements` | Employee | employee | Form klaim + upload + status | `reimbursements`, Storage |
| `/employee/profile` | Employee | employee | Profil & rekening (masking) | `employees` |
| `/superadmin/dashboard` ★ | AppShell | superadmin | Metrik global SaaS | RPC agregat (§9-F) |
| `/superadmin/tenants` | AppShell | superadmin | Daftar tenant, paket, Active/Suspend | `companies` |
| `**` + error pages ★ | Public | — | 404, 403, 500, offline, session expired, maintenance | — |

★ = ada di Figma, **tidak ada** di handbook lama.
Guard yang dibuat: `guestGuard`, `authGuard`, `roleGuard(role)`. Redirect login: `superadmin→/superadmin/dashboard`, `company_admin→/admin/dashboard`, `employee→/employee/payslips`.

---

## 7. Desain

**Gaya:** Modern Precision Fintech — bersih, kontras tinggi, garis 1px, bayangan minimal. **Dilarang:** gradasi ungu-biru, shadow tebal, ilustrasi 3D, ubah logo.

**Token (sumber: Figma Variables → CSS var → Tailwind)**

| Peran | Hex | Tailwind |
|---|---|---|
| Canvas | `#FAFAFA` | `bg-zinc-50` |
| Surface | `#FFFFFF` | `bg-white` |
| Border | `#E4E4E7` | `border-zinc-200` |
| Teks utama / tombol primer | `#09090B` | `zinc-950` |
| Aksen brand (ikon, fill, grafik) | `#059669` | `emerald-600` |
| Teks hijau & link (WCAG AA) | `#047857` | `text-emerald-700` |
| Warning | `#D97706` / teks amber-700 di amber-50 | — |
| Danger | `#DC2626` / teks red-700 di red-50 | — |

Proporsi 60–30–10. Variables Figma: Primitives, Semantics (**Light + Dark**), Dimensions, Typography. Radius: `lg` 8px (tombol/input), `xl` 12px (kartu/modal). Grid kelipatan 4/8px. Fokus: stroke 2px.

**Tipografi:** Display 40/48 · H1 32/40 · H2 24/32 · H3 20/28 · H4 18/26 · Body 16/14/13 · Caption 12 · Overline 11 · KPI 36/44 · Tabel 14 rata kanan. Semua `tabular-nums`; **Take-Home Pay = SemiBold**, lainnya Medium/Regular (tanpa Bold). Rekening = IBM Plex Mono.

**Layout shell**
| Shell | Dipakai | Spesifikasi |
|---|---|---|
| `PublicLayout` | Landing, auth, error | Navbar sticky, scroll storytelling |
| `AppShellLayout` | Admin & Superadmin | Sidebar 240px (drawer di mobile), topbar 64px + breadcrumb |
| `EmployeePortalLayout` | Employee | Mobile-first 375px, maks. 3 tab (Slip, Reimbursement, Profil), tap target ≥44px |

**Komponen Figma → Angular:** `mnk-button`, `mnk-currency-input`, `mnk-status-chip`, `mnk-payroll-table`, `mnk-payroll-stepper`, `mnk-payslip-card`, `mnk-reimbursement-card`, `mnk-audit-diff-row`, `mnk-tenant-row`. Ikon: `<i class="pi pi-*">`.

**4 kondisi wajib tiap halaman data:** Loading (skeleton) · Empty (+CTA) · Error (+Coba Lagi) · Toast. Modal konfirmasi untuk aksi destruktif (Mark Paid, Suspend, Hapus).

**Format data:** Rupiah `Rp 12.500.000` · tanggal `24 Nov 2026` · rekening `BCA •••• 4821` · no. slip `MNR-202611-0042`. Data demo: PT Kreasi Nusantara Digital (12 karyawan, riwayat payroll 3 bulan) + 2 tenant lain.

**Struktur file Figma (14 halaman):** 00 Cover · 01 Changelog · 02 Brand · 03 Foundations · 04 Components · 05 Patterns · 06 Layouts · 07 Public · 08 Admin · 09 Employee · 10 Superadmin · 11 Prototype (6 alur) · 12 Ready for Dev · 13 Archive · 14 Device Mockups. **Screens 07–10 = acuan visual utama.**

---

## 8. Aturan Emas (wajib, termasuk saat vibe coding)

1. **Tidak ada logika bisnis di frontend.** Daftar, hitung gaji, kunci klaim, status paid → hanya lewat RPC.
2. **Nama tabel/kolom/RPC persis seperti DB** (bagian 5 + migrasi 3B), bukan nama di handoff Figma.
3. **Token desain saja** — tidak hardcode warna/font/spacing.
4. **4 kondisi layar** di setiap halaman data.
5. **Data realistis Indonesia** (format §7).
6. **Rahasia:** frontend hanya `SUPABASE_URL` + `ANON_KEY`. `SERVICE_ROLE_KEY` & password DB **dilarang** di frontend/GitHub (hanya boleh di secret Edge Function). `.env` masuk `.gitignore`; repo Private.
7. **Evolusi DB:** tabel baru wajib punya `company_id` + RLS langsung aktif; jangan matikan RLS; jangan hapus `ON DELETE RESTRICT`; simpan setiap SQL di `supabase/migrations/` berurutan.
8. Prompt AI selalu memuat: nama tabel/RPC terkait + token desain + 4 kondisi layar + "jangan ubah logika bisnis".

---

## 9. Daftar Periksa Teknis (cek terhadap kode & DB yang sudah jadi — status per butir: ✅ sudah / ❌ belum / ➖ ditunda)

Urut prioritas. **Keputusan** = rekomendasi default; ubah kalau tidak setuju.

### 🔴 Blocker (tanpa ini fitur inti tidak jalan)

**A. Admin tidak bisa membuat akun login karyawan.**
`employees.profile_id` butuh baris `profiles` ← `auth.users`, tapi form "Tambah Karyawan" tidak punya email/password, dan Admin tidak boleh `signUp` (akan menimpa sesinya).
**Keputusan:** Edge Function `invite-employee` (service role di secret server) → `auth.admin.inviteUserByEmail` + insert `profiles` (`employee`) + link `employees.profile_id`. Tambah field *Email Karyawan* di form. Cek kuota paket di fungsi yang sama.

**B. Verifikasi email vs `register_company`.**
Figma punya `/verify-email`, tapi `register_company` butuh `auth.uid()` — setelah `signUp` dengan konfirmasi email aktif **belum ada sesi**, RPC gagal ("Harus login").
**Keputusan (MVP):** matikan *Confirm email* di Supabase Auth; `/verify-email` jadi halaman informasi saja. Opsi lanjut: simpan data perusahaan di `user_metadata`, panggil RPC pada login pertama.

**C. Rumus Take Home Pay belum sama.**
PRD/Figma: `THP = (Gaji Pokok + Tunjangan Tetap + Lembur/Bonus + Reimbursement) − (Potongan Tetap + Potongan Lain)`. DB: `generate_payroll_run` hanya `base_salary + reimbursement`; `allowances`/`deductions` selalu 0; `employees` tak punya kolom tunjangan/potongan.
**Keputusan:** migrasi:
- `employees` + `fixed_allowance`, `fixed_deduction` (BIGINT, default 0)
- `payroll_items` + `overtime_bonus`, `other_deductions`
- update `generate_payroll_run` (salin tunjangan/potongan tetap, hitung `net_salary` sesuai rumus)
- RPC baru `update_payroll_item_adjustment(item_id, overtime_bonus, other_deductions)` (hanya untuk run `draft`, hitung ulang `net_salary` & `total_disbursed`)

### 🟠 Tinggi

**D. Paket & kuota tidak konsisten.** Figma: Starter ≤15, "Pro / Business" tanpa batas. DB: `starter/pro/enterprise`, `max_employees` default 25, **tidak ada penegakan**.
**Keputusan:** default `max_employees = 15`; Pro = `2147483647`; label UI "Pro / Business" = nilai DB `pro` (`enterprise` dicadangkan); trigger `BEFORE INSERT ON employees` menolak bila melebihi kuota.

**E. Nama di handoff Figma ≠ nama di DB.** **DB menang.**

| Figma "Ready for Dev" | Gunakan |
|---|---|
| `tenant_id`, `tenants` | `company_id`, `companies` |
| `register_tenant` | `register_company` |
| `mark_paid` | `mark_payroll_paid` |
| `payslips` | `payroll_items` |
| `AdminGuard / EmployeeGuard / SuperadminGuard` | `roleGuard('company_admin' / 'employee' / 'superadmin')` |
| `set_tenant_status`, `plan_tier` | update `companies.status` / `companies.plan` (superadmin sudah punya policy FOR ALL) |

**F. RPC agregat yang diminta Figma belum ada.** `get_admin_dashboard_kpi` (total bulan ini, tren 6 bln, beban per divisi, klaim pending, kuota) dan `get_global_saas_metrics` (jumlah tenant, aktif/suspend, total karyawan, Pro vs Starter, registrasi per bulan).
**Keputusan:** buat sebagai RPC `SECURITY DEFINER` dengan cek role. Superadmin hanya boleh dapat **hitungan/agregat**, bukan baris gaji (RLS tidak memberi superadmin akses `employees`).

**G. Admin bisa merusak anti-fraud.** Policy `FOR ALL` untuk Admin di `payroll_runs`, `payroll_items`, `reimbursements` → Admin bisa `UPDATE/DELETE` slip & run yang sudah `paid`, dan lewat API langsung (bukan RPC). Ini melemahkan klaim "audit log tidak bisa dimanipulasi".
**Keputusan:** ganti ke `SELECT` saja untuk `payroll_*`; semua tulis via RPC. `reimbursements`: Admin hanya `UPDATE` (approve/reject) tanpa `DELETE`. Tambah trigger audit untuk `payroll_items` dan untuk approve/reject klaim (saat ini hanya gaji & rekening yang dicatat).

**H. Data perusahaan & karyawan yang ditampilkan desain belum ada kolomnya.**
| Dipakai di Figma | Kolom DB | Keputusan |
|---|---|---|
| Alamat (kop slip), logo, NPWP, rekening sumber | tidak ada | `companies` + `address`, `logo_url`; `register_company` + `p_address`. NPWP & rekening sumber → **ditunda** (hapus dari checklist onboarding, jadi 2 langkah wajib+2 opsional) |
| Status kerja (Tetap/Kontrak) | hanya active/inactive | `employees` + `employment_type` |
| No. ref slip `MNR-YYYYMM-####` | tidak ada | `payroll_items` + `ref_number` UNIQUE, dibuat di `generate_payroll_run` (urut per perusahaan per bulan) |
| NPWP, BPJS, PTKP, lokasi kerja, "Ajukan Koreksi Data" | tidak ada | **Di luar MVP** — sembunyikan/hapus dari layar karyawan |
| Status per baris (Paid/Pending, "Tandai Disetujui") | status hanya di level `payroll_runs` | Hapus status per baris; gunakan status run |

### 🟡 Sedang

**I. Tenant suspended hanya dicegat di UI.** RLS tidak memeriksa `companies.status`; user suspended masih bisa memanggil API langsung.
**Keputusan:** `get_my_company_id()` mengembalikan `NULL` bila tenant suspended + RPC `get_my_company_status()` untuk halaman `/account-suspended`.

**J. Font berbeda antar dokumen.** Handbook: Plus Jakarta Sans + JetBrains Mono. Figma v2.1.0 (lebih baru): Hanken Grotesk + IBM Plex Mono. **Keputusan: Figma.** Perbarui handbook (sudah di dokumen ini).

**K. Kebersihan Figma:** teks liar `"Bagus euyyyy"` di halaman 09; placeholder `[PLACEHOLDER: ALASAN KOREKSI DATA]`; angka mock tidak konsisten (subtotal Rp 144 jt vs 151,4 jt; THP Rp 8.500.000 vs 8.111.111; nomor rekening Budi berbeda antara slip & profil); halaman 13 Archive berisi board lama (backup, jangan dipakai); 3 komentar "perbaikan ai" sudah resolved. Rapikan sebelum ambil screenshot slide.

**L. Dark mode** ada di Variables tapi tidak di handbook. **Keputusan:** MVP **light only**; token tetap pakai CSS variable agar dark mode bisa menyusul.

**M. File tidak tersedia di sini:** `PRD_Monerik.md` (rujukan "FR-x.x" di Figma). Simpan di `docs/`.

**N. Klaim angka slide belum terukur** ("hemat 75%", "<15 menit", "0% salah kirim"). Ukur saat demo (stopwatch daftar→payroll→CSV) atau tulis sebagai "target".

---

## 10. Roadmap (sisa pekerjaan)

### Fase 7A — Audit pasca-build (±0,5–1 hari) ← SEBELUM push/deploy
- [ ] Jalankan `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public'` → 8 tabel harus `true`
- [ ] **Uji lintas-tenant** (2 akun beda perusahaan lewat API/Supabase client): tidak bisa baca data satu sama lain; karyawan tidak bisa baca slip karyawan lain
- [ ] Cek §9-G: apakah Admin masih bisa `UPDATE/DELETE` `payroll_items`/`payroll_runs` berstatus paid? Jika ya, perketat RLS (SELECT saja + tulis via RPC)
- [ ] Cek §9-I: tenant suspended masih bisa panggil API? Perbaiki di RLS bila perlu
- [ ] Verifikasi cara karyawan dibuat (§9-A), alur daftar (§9-B), rumus THP (§9-C), kuota paket (§9-D) → tandai ✅/❌/➖ di §9
- [ ] Pindahkan semua SQL yang pernah dijalankan manual ke `supabase/migrations/`
- [ ] Scan repo & bundle: tidak ada `service_role`, password DB, atau `.env` ter-commit (`git log -p | grep -i service_role`)
- [ ] Tambah 3–5 tes RLS/RPC (unit test UI saja tidak membuktikan keamanan data)

**DoD:** butir keamanan lulus; tidak ada celah Admin ubah slip paid.

### Fase 7B — Push & Deploy
- [ ] GitHub repo **Private**; `.gitignore` memuat `.env*`; sertakan `.env.example` kosong
- [ ] Hubungkan Vercel/Netlify; env vars **hanya** `SUPABASE_URL` + `SUPABASE_ANON_KEY`
- [ ] SPA fallback aktif (`vercel.json` / `public/_redirects`); tes refresh langsung di `/admin/payroll`
- [ ] Supabase Auth → URL Configuration: tambahkan URL produksi (Site URL & Redirect URLs)
- [ ] Pastikan bucket `receipts` tetap Private di produksi

**DoD:** URL publik jalan; refresh di rute dalam tidak 404; login & upload struk berfungsi.

### Fase 7C — Live testing & data demo
- [ ] Seed: PT Kreasi Nusantara Digital (12 karyawan, payroll 3 bulan) + 2 tenant lain
- [ ] Skenario penuh di URL publik (HP + laptop): daftar → tambah karyawan → klaim → approve → generate → CSV → paid → slip → audit log → suspend tenant
- [ ] Ukur waktu (stopwatch): daftar perusahaan, payroll + CSV → dasar klaim angka slide (§9-N)

### Fase 7D — Slide
- [ ] Screenshot bersih: Desktop 1440px (landing, dashboard analitik, payroll, superadmin), Mobile 375px (slip, klaim)
- [ ] Rakit 8 slide sesuai kerangka (tanpa kode) + QR code & URL
- [ ] Sesuaikan klaim angka dengan hasil ukur nyata

**DoD:** deck siap presentasi, URL live stabil, repo privat.

### Backlog setelah selesai (opsional)
Selaraskan UI dengan Figma (font, token, layar yang dilewati) · dark mode · PPh 21/BPJS/absensi (wajib migrasi baru dengan `company_id` + RLS) · "Ajukan Koreksi Data".

---

## 11. Checklist Kesiapan

- [ ] Logo SVG 3 variasi diekspor · [ ] Token Figma → Tailwind · [ ] Node/Angular CLI/Git terpasang
- [ ] Project URL & anon key siap (service key **tidak** disalin ke mana pun selain Supabase secrets)
- [ ] Data simulasi 3 tenant siap · [ ] `PRD_Monerik.md` tersimpan di `docs/`

## 12. Glosarium file

| File | Fungsi |
|---|---|
| `README.md` (ini) | Acuan tunggal proyek |
| `PRD_Monerik.md` | Persyaratan produk (FR-x.x) — internal |
| Kerangka Slide / Case Study Deck | Presentasi eksternal, tanpa kode |
| `monerik-design-system.figcraft` | Desain lengkap + handoff |
| `supabase/migrations/*.sql` | Riwayat skema DB |