# MASTER PROJECT HANDBOOK: MONERIK
**Smart Multi-Tenant Payroll & Payslip SaaS**

* **Versi Dokumen:** 1.0 (Transisi Fase 3 Desain → Fase 4 Praktik Coding)
* **Pembaruan Terakhir:** 24 November 2026
* **Tech Stack:** Angular (Standalone + Route Guards) + Tailwind CSS + Supabase (PostgreSQL, Auth, RLS, Storage) + Vercel/Netlify
* **Status Repositori:** Privat (*GitHub Private Repository*)
* **Tujuan Akhir:** 1 Aplikasi Web Fullstack Siap Pakai (*Live URL*) + 1 *Product Case Study Deck* (PowerPoint tanpa menampilkan kode sumber)

---

## 1. Proyek Apa yang Sedang Dibangun?

**Monerik** adalah platform web berbasis **Multi-Tenant SaaS** (*Software as a Service*) untuk pengelolaan gaji karyawan (*payroll*), klaim *reimbursement*, analitik beban gaji per divisi, ekspor rekap transfer bank, hingga penerbitan slip gaji digital bagi UMKM berkembang dan startup di Indonesia (skala 10–100 karyawan).

### Masalah yang Diselesaikan vs. Solusi Monerik
| Masalah di Lapangan (Cara Lama) | Solusi yang Diberikan Monerik |
| :--- | :--- |
| Rekap gaji pokok, lembur, dan klaim tersebar di banyak file Excel sehingga rawan salah hitung. | Kalkulasi *Take Home Pay* otomatis di server database; klaim *reimbursement* yang disetujui otomatis masuk ke slip gaji bulan berjalan. |
| Pemilik usaha kesulitan memantau tren biaya gaji per divisi dan rawan manipulasi data gaji internal. | Dashboard analitik beban gaji per divisi + **Audit Log Anti-Kecurangan** (*append-only*) yang otomatis merekam setiap perubahan gaji dan nomor rekening. |
| Tim Finance mengetik ulang nomor rekening satu per satu untuk transfer bank, lalu mengirim slip manual lewat chat. | **1-Klik Export CSV Rekap Transfer Bank** siap proses + **Slip Gaji Digital** otomatis terbit di portal masing-masing karyawan saat status diubah ke *Paid*. |
| Risiko kebocoran data sensitif antar-karyawan atau antar-perusahaan. | Arsitektur **Multi-Tenant dengan Isolasi Data 3-Level** (Row Level Security di PostgreSQL). |

---

## 2. Cara Kerja Sistem & Peran Pengguna

Monerik dirancang sebagai ekosistem dengan **4 peran pengguna** yang masing-masing memiliki ruang kerja dan batasan akses tegas:

1. **Pengunjung Publik (*Visitor*)**
   * Mengakses *Landing Page* untuk mempelajari nilai produk, fitur, dan keamanan Monerik.
   * Melakukan pendaftaran perusahaan mandiri (*Self-Service Onboarding*) dalam waktu kurang dari 2 menit.
2. **Superadmin (*Platform Owner*)**
   * Memantau statistik global seluruh perusahaan (*tenant*) terdaftar.
   * Mengatur kuota/paket layanan (*Starter*, *Pro*, *Enterprise*) serta mengaktifkan (`active`) atau menangguhkan (`suspended`) akses perusahaan tertentu tanpa ikut campur mengubah nominal gaji operasional.
3. **Company Admin / HR Finance (*Desktop-First*)**
   * Mengelola profil perusahaan, departemen, data karyawan, struktur gaji pokok, dan rekening bank.
   * Memverifikasi foto struk *reimbursement* (*Approve/Reject*).
   * Menjalankan siklus penggajian bulanan (*Payroll Run*), mengekspor rekap transfer bank (CSV), melihat grafik beban biaya per divisi, dan memantau *Audit Log*.
4. **Karyawan / Employee (*Mobile-First*)**
   * Melihat riwayat slip gaji pribadi yang berstatus `paid` dan mengunduh/mencetak versi PDF.
   * Mengajukan klaim *reimbursement* beserta unggah foto struk langsung dari HP.
   * Memeriksa profil kepegawaian dan kecocokan nomor rekening penerima (*read-only*).

---

## 3. Alur Kerja Utama (End-to-End Flows)

### A. Alur Pendaftaran Perusahaan (*Onboarding*)
1. Pengunjung membuka `/` (*Landing Page*) → klik **Daftarkan Perusahaan** (`/register-company`).
2. Mengisi data perusahaan dan akun pemilik → Angular memanggil `auth.signUp()` lalu memanggil fungsi server `register_company`.
3. Database otomatis membuat `company_id` baru berstatus `active` dan menetapkan akun tersebut sebagai `company_admin` → langsung masuk ke `/admin/dashboard`.

### B. Alur Reimbursement Terintegrasi (Anti-Klaim Ganda)
1. Karyawan mengunggah foto struk ke Supabase Storage (`receipts/{company_id}/...`) dan mengirim formulir klaim → status tercatat `pending`.
2. Company Admin memeriksa bukti struk di `/admin/reimbursements` → klik **Approve** (status menjadi `approved`).
3. Saat Admin menjalankan siklus gaji bulan berjalan, database otomatis menarik seluruh klaim `approved` yang belum memiliki `payroll_item_id`, menambahkannya ke *Take Home Pay*, dan mengikatnya ke slip gaji tersebut.
4. Begitu siklus gaji dikunci menjadi `paid`, seluruh klaim terkait ikut terkunci menjadi `paid` sehingga tidak akan pernah terbayar dua kali.

### C. Alur Siklus Penggajian & Slip Gaji Digital
1. Admin membuka `/admin/payroll` → memilih bulan & tahun → klik **Buat Siklus Gaji** (memanggil RPC `generate_payroll_run`).
2. Sistem membuat amplop `payroll_runs` (`draft`) beserta salinan (*snapshot*) gaji dan nomor rekening tiap karyawan aktif di `payroll_items`.
3. Admin meninjau angka → klik **Export CSV Rekap Bank** untuk kebutuhan transfer massal.
4. Setelah transfer selesai, Admin klik **Tandai Dibayar** (memanggil RPC `mark_payroll_paid`) → status berubah `paid`, *reimbursement* terkunci, aksi tercatat di `audit_logs`, dan slip gaji langsung muncul di portal karyawan.

### D. Alur CCTV Audit Log Anti-Kecurangan
1. Kapan pun terjadi perubahan pada `base_salary` atau `bank_account_number` di tabel `employees`, PostgreSQL Trigger (`trg_audit_employee_payroll`) otomatis menyala di belakang layar.
2. Trigger memotret nilai sebelum (*Before*) dan sesudah (*After*), pelaku (`actor_id`), serta waktu presisi, lalu menyimpannya ke `audit_logs`.
3. Karena `audit_logs` hanya memiliki izin `SELECT` pada RLS, tidak ada satu pun pengguna (termasuk Admin) yang bisa mengubah atau menghapus jejak tersebut.

---

## 4. Fondasi Teknis yang Sudah Dikunci (Single Source of Truth)

### A. Arsitektur Database Supabase (Selesai di Fase 2)
Seluruh logika keamanan dan perhitungan kritis dikunci di level PostgreSQL agar tetap aman meskipun frontend dibangun dengan bantuan *vibe coding*:
* **8 Tabel Inti:** `companies`, `profiles`, `departments`, `employees`, `payroll_runs`, `payroll_items`, `reimbursements`, `audit_logs`.
* **Keamanan Multi-Tenant (RLS):** Aktif di seluruh 8 tabel menggunakan fungsi pembantu `get_my_company_id()` dan `get_my_role()`.
* **Database Trigger:** `trg_audit_employee_payroll` untuk pencatatan otomatis perubahan gaji & rekening.
* **3 Fungsi Server (RPC):**
  1. `register_company(p_company_name, p_industry, p_full_name)`
  2. `generate_payroll_run(p_month, p_year)`
  3. `mark_payroll_paid(p_run_id)`
* **Storage Privat:** Bucket `receipts` (Public OFF) dengan isolasi folder berbasis `company_id`.

### B. Standar Desain & Visual (Modern Precision Fintech)
* **Logo Monerik:** Sudah final (dilarang diubah, digambar ulang, atau diganti; tersedia dalam variasi Light, Dark, dan Monochrome untuk cetak PDF).
* **Palet Warna (Proporsi 60–30–10):**
  * Canvas: `#FAFAFA` (`bg-zinc-50`) | Surface: `#FFFFFF` (`bg-white`) | Border 1px: `#E4E4E7` (`border-zinc-200`)
  * Teks Utama & Tombol Primer: Deep Obsidian `#09090B` (`zinc-950`)
  * Aksen Brand (Ikon/Fill/Grafik): Signal Emerald `#059669` (`emerald-600`)
  * Teks Hijau & Link (Lolos WCAG AA): Emerald 700 `#047857` (`text-emerald-700`)
  * Status: Warning Amber (`#D97706` / `amber-700` di atas `amber-50`), Danger Red (`#DC2626` / `red-700` di atas `red-50`)
* **Tipografi:** `Plus Jakarta Sans` (UI & judul) + `JetBrains Mono` / wajib `tabular-nums` (angka Rupiah & nomor rekening agar sejajar vertikal).
* **Aturan Kualitas UI:** Grid kelipatan 4/8px, kontras minimal WCAG AA, larangan gradasi ungu-biru/bayangan tebal, serta **4 kondisi wajib di setiap halaman** (Loading Skeleton, Empty State + CTA, Error State + Coba Lagi, dan Toast Feedback).

### C. Peta Rute Halaman Angular & Role Guards
| Jalur URL | Layout Shell | Role Guard | Fokus Halaman |
| :--- | :--- | :--- | :--- |
| `/` | `PublicLayout` | Publik | Landing Page Monerik |
| `/login` & `/register-company` | `PublicLayout` | `guestGuard` | Login terpadu & pendaftaran perusahaan |
| `/admin/dashboard` | `AppShellLayout` | `company_admin` | KPI gaji, grafik beban per divisi, klaim pending |
| `/admin/employees` | `AppShellLayout` | `company_admin` | Master karyawan, divisi, gaji pokok & rekening |
| `/admin/payroll` | `AppShellLayout` | `company_admin` | Generate payroll, detail slip, Export CSV, Mark Paid |
| `/admin/reimbursements` | `AppShellLayout` | `company_admin` | Verifikasi struk & Approve/Reject klaim |
| `/admin/audit-logs` | `AppShellLayout` | `company_admin` | Tabel read-only CCTV perubahan Before → After |
| `/employee/payslips` | `EmployeePortalLayout` | `employee` | Daftar slip gaji pribadi & cetak PDF |
| `/employee/reimbursements` | `EmployeePortalLayout` | `employee` | Form klaim + upload struk + status timeline |
| `/employee/profile` | `EmployeePortalLayout` | `employee` | Profil & cek nomor rekening pribadi |
| `/superadmin/tenants` | `AppShellLayout` | `superadmin` | Pantau perusahaan, ubah paket, Active/Suspend |

---

## 5. Proses & Metodologi Pembuatan

Proyek ini menggunakan pendekatan **Hybrid Engineering** agar cepat selesai namun tetap kokoh secara keamanan dan kualitas produk:
1. **Database-First (Manual Control):** Struktur tabel, RLS, Trigger, dan RPC dirancang dan dieksekusi langsung di Supabase sebagai benteng utama.
2. **Structured Vibe Design (Figma):** Menggunakan *Design System* dan *Master Prompt* ketat berbasis variabel (Light/Dark, WCAG AA, data Rupiah asli) sebelum masuk ke kode.
3. **Guided Vibe Coding (Angular + Tailwind):** Frontend dibangun bertahap per fitur dengan mengacu langsung pada nama tabel/RPC Supabase dan token Tailwind dari Figma.
4. **Privasi Kode & Presentasi Paralel:** Seluruh kode disimpan di **GitHub Private Repository** dan di-deploy lewat Vercel/Netlify. Setiap hasil fase langsung dirangkum ke dalam slide **Product Case Study Deck** (tanpa menampilkan kode).

---

## 6. Timeline Lengkap & Pelacak Progres (14 Hari / 7 Fase)

| Fase | Jadwal | Fokus & Deliverable Utama | Status Saat Ini |
| :--- | :--- | :--- | :--- |
| **Fase 1** | Hari 1–2 | Validasi Masalah, Lean Canvas, PRD Final, & Kerangka 8 Slide PPT. | **SELESAI** |
| **Fase 2** | Hari 3–4 | ERD 8 Tabel, RLS Multi-Tenant, Trigger Audit Log, 3 RPC, & Storage `receipts` di Supabase. | **SELESAI** |
| **Fase 3** | Hari 5–6 | Design System (Figma Variables), Logo Final, 3 Layout Shells, Prototype, & Handoff Dev. | **SEDANG BERJALAN (Hampir Selesai)** |
| **Fase 4** | Hari 7 | Setup Proyek Angular + Tailwind Tokens, Struktur Folder, Koneksi Supabase, & GitHub Private Repo. | **BERIKUTNYA** |
| **Fase 5** | Hari 8–10 | Implementasi Auth, Role Guards, 3 Layout Shells, serta Modul Onboarding, Karyawan, & Superadmin. | Belum Mulai |
| **Fase 6** | Hari 11–12 | Implementasi Payroll Run, Export CSV, Analitik Grafik, Reimbursement + Storage, Audit Log, & Data Simulasi Nyata (*PT Kreasi Nusantara Digital*). | Belum Mulai |
| **Fase 7** | Hari 13–14 | Audit Responsif & Keamanan, Deployment ke Vercel/Netlify, Live Testing, & Finalisasi Slide PowerPoint + QR Code Demo. | Belum Mulai |

---

## 7. Panduan Keberlanjutan Proyek (Continuity & Maintenance Kit)

Agar proyek ini tidak mangkrak, tidak rusak saat dikembangkan di kemudian hari, dan selalu mudah dilanjutkan (baik oleh dirimu sendiri maupun saat dibantu AI), patuhi 5 aturan berikut:

### 1. Aturan Emas Saat Vibe Coding (AI Guardrails)
Setiap kali meminta bantuan AI menulis komponen Angular baru, selalu sertakan 4 pagar ini:
* **Jangan ubah logika bisnis di frontend:** Rumus gaji final, pendaftaran perusahaan, dan penguncian *reimbursement* wajib memanggil RPC Supabase yang sudah ada (`register_company`, `generate_payroll_run`, `mark_payroll_paid`), bukan dihitung ulang secara manual di TypeScript.
* **Patuhi skema persis:** Selalu rujuk nama tabel dan kolom persis seperti di Fase 2 (misal `base_salary`, `net_salary`, `payroll_runs`).
* **Patuhi Design Tokens:** Wajib pakai palet Zinc + Emerald, `tabular-nums` untuk nominal Rupiah, dan sertakan 4 kondisi layar (Loading/Empty/Error/Toast).
* **Gunakan data realistis Indonesia:** Format Rupiah (`Rp 12.500.000`), tanggal (`24 Nov 2026`), dan masking rekening (`•••• 4821`).

### 2. Keamanan Kunci Rahasia & Repositori
* **Yang BOLEH masuk ke file environment Angular:** Hanya `SUPABASE_URL` dan `SUPABASE_ANON_KEY`.
* **Yang DILARANG KERAS masuk ke frontend / GitHub:** `SUPABASE_SERVICE_ROLE_KEY` dan password database.
* Pastikan file `.env` / environment rahasia tercantum di `.gitignore` dan repositori GitHub selalu dalam status **Private**.

### 3. Aturan Evolusi Database (Jika Menambah Fitur Baru)
* Jika di masa depan ingin menambah fitur (misal perhitungan PPh 21, BPJS, atau absensi), gunakan perintah `ALTER TABLE` atau buat tabel baru yang **wajib memiliki kolom `company_id`** dan **wajib langsung mengaktifkan RLS**.
* Jangan pernah mematikan RLS atau menghapus batasan `ON DELETE RESTRICT` pada `payroll_items`.
* Simpan setiap skrip perubahan SQL di folder khusus dokumentasi lokal (misal `/supabase/migrations/`) secara berurutan agar riwayat struktur database selalu terlacak.

### 4. Checklist Kesiapan Transisi (Figma → Coding → Deploy)
* [ ] Aset SVG Logo Monerik (Light, Dark, Monochrome) sudah diekspor.
* [ ] Daftar token warna & font dari Figma siap dimasukkan ke konfigurasi Tailwind.
* [ ] Node.js, Angular CLI, dan Git sudah terpasang di laptop.
* [ ] `Project URL` dan `Anon Key` Supabase sudah disiapkan.
* [ ] Data simulasi 3 perusahaan (termasuk *PT Kreasi Nusantara Digital* dengan riwayat payroll 3 bulan) disiapkan untuk demo live & screenshot PPT.

### 5. Sinkronisasi dengan Slide PowerPoint
Setiap kali satu modul selesai dibangun dan tampil rapi di browser, langsung ambil tangkapan layar resolusi tinggi (*Desktop* 1440px untuk Admin/Landing & *Mobile* 375px untuk Portal Karyawan) dan simpan di folder khusus aset presentasi agar di Hari 14 kamu tinggal merakitnya ke PowerPoint tanpa terburu-buru.