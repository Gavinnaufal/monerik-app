# KERANGKA SLIDE POWERPOINT (PRODUCT CASE STUDY DECK)

**Produk:** Monerik — Smart Multi-Tenant Payroll & Payslip SaaS

**Catatan Privasi:** Seluruh materi slide berfokus pada **masalah bisnis, solusi, nilai tambah perusahaan, alur kerja, arsitektur abstrak, dan demo langsung**. Tidak ada kode sumber (*source code*) maupun kredensial yang ditampilkan di dalam slide.

## Slide 1: Cover / Judul Presentasi

* **Judul Besar:** **MONERIK**

* **Subjudul:** *Platform SaaS Pengelolaan Gaji Karyawan, Analitik Biaya, & Slip Gaji Digital*

* **Elemen Visual:** Logo Monerik, *mockup* tampilan **Landing Page**, **Dashboard Analitik Perusahaan**, dan **Slip Gaji Digital** di laptop & HP, serta namamu sebagai *Product Creator / Fullstack Developer*.

## Slide 2: Latar Belakang & Masalah (*The Problem*)

* **Headline:** Mengapa Pengelolaan Gaji Manual Menghambat Skala Bisnis?

* **4 Poin Masalah Utama (gunakan ikon visual):**

  1. **Rawan Salah Hitung:** Rekap gaji pokok, lembur, *reimbursement*, dan potongan di banyak file Excel memicu kesalahan nominal.

  2. **Buta Biaya & Rawan Manipulasi:** Pemilik usaha sulit memantau tren beban gaji per divisi dan tidak ada jejak riwayat (*audit log*) saat nominal diubah.

  3. **Transfer & Distribusi Lambat:** Finance mengetik ulang nomor rekening untuk transfer, lalu HR mengirim slip gaji satu per satu via chat.

  4. **Risiko Kebocoran Data:** File *spreadsheet* gaji sangat sensitif dan berisiko salah kirim antar-karyawan.

## Slide 3: Solusi & Nilai Utama (*The Solution & UVP*)

* **Headline:** Memperkenalkan **Monerik**: Satu Platform SaaS untuk Seluruh Siklus Penggajian.

* **Penjelasan Singkat:** Platform *multi-tenant* di mana perusahaan dapat mendaftar mandiri, mengelola gaji beserta klaim karyawan, memantau anggaran lewat analitik visual, hingga mengekspor rekap transfer bank dalam satu tempat.

* **4 Pilar Solusi:**

  1. **Self-Service Onboarding:** Daftar perusahaan lewat *Landing Page* dalam $< 2$ menit.

  2. **Otomasi Gaji & Reimbursement:** Klaim yang disetujui otomatis masuk ke hitungan *Take Home Pay*.

  3. **Alat Bantu Finance & Owner:** Grafik beban gaji per divisi, **Export CSV Rekap Bank**, dan **Audit Log** transparan.

  4. **Slip Gaji Digital Instan:** Sekali klik *Paid*, slip gaji ber-referensi unik langsung tersedia di akun karyawan.

## Slide 4: Ekosistem Pengguna & Aktivitas Utama (*Lean Canvas Summary*)

* **Headline:** 4 Peran Terintegrasi dalam Ekosistem Monerik

* **Visualisasi 4 Kartu Peran:**

  1. **Pengunjung Publik (Landing Page):** Mempelajari solusi Monerik $\rightarrow$ Mendaftarkan perusahaan baru secara mandiri.

  2. **Superadmin (Platform Owner):** Memantau seluruh perusahaan terdaftar $\rightarrow$ Mengatur status aktif/tangguhkan (*suspend*) & kuota paket layanan SaaS.

  3. **Company Owner / HR Finance:** Mengelola karyawan & divisi $\rightarrow$ Menyetujui *reimbursement* $\rightarrow$ Menjalankan *payroll*, memantau analitik biaya, & ekspor rekap transfer bank.

  4. **Karyawan:** Login mandiri $\rightarrow$ Mengajukan *reimbursement* $\rightarrow$ Mengunduh/mencetak Slip Gaji Digital resmi perusahaan.

## Slide 5: Fitur Unggulan yang Membantu Perusahaan (*Business Value Features*)

* **Headline:** Lebih dari Sekadar Hitung Gaji — Didesain untuk Efisiensi Keuangan Perusahaan

* **Sorotan 4 Fitur Praktis (tampilkan potongan visual UI):**

  * **Analitik Beban Gaji per Divisi:** Grafik tren bulanan & komposisi biaya tiap departemen untuk membantu keputusan anggaran pemilik usaha.

  * **1-Klik Export Rekap Transfer Bank (CSV):** Menghasilkan daftar rekening & nominal bersih siap proses di sistem perbankan perusahaan.

  * **Klaim Reimbursement Terintegrasi:** Memutus antrean kuitansi manual—begitu HR menyetujui klaim, nominal otomatis terakumulasi di gaji bulan berjalan.

  * **Audit Log Anti-Kecurangan:** Setiap perubahan gaji dan penguncian *payroll* tercatat otomatis dengan nama pelaku dan *timestamp*.

## Slide 6: Alur Kerja Aplikasi (*User Flow*)

* **Headline:** Perjalanan Lengkap dari Pendaftaran hingga Gaji & Slip Diterima

* **Diagram Alur Visual (Kotak & Panah):**

  1. `Landing Page & Daftar Perusahaan` $\rightarrow$ `Terpantau di Panel Superadmin`

  2. `Setup Divisi, Karyawan & Struktur Gaji` $\rightarrow$ `Approval Reimbursement`

  3. `Generate Payroll (Draft)` $\rightarrow$ `Konfirmasi Bayar (Paid) & Tercatat di Audit Log`

  4. `Finance Export CSV Rekap Bank` + `Karyawan Akses Slip Gaji Digital`

## Slide 7: Arsitektur Sistem & Keamanan Multi-Tenant (*High-Level Architecture*)

* **Headline:** Arsitektur Skalabel dengan Isolasi Data 3-Level

* **Diagram Blok Abstrak (Tanpa Kode):**

  * **Antarmuka Web Modular (Angular):** Memisahkan secara tegas area publik (*Landing Page*), panel **Superadmin**, ruang kerja **Perusahaan**, dan portal **Karyawan**.

  * **Keamanan Database Cloud (Supabase Multi-Tenant RLS):** Menjamin isolasi berlapis—Perusahaan A mustahil melihat data Perusahaan B, slip gaji hanya terbuka bagi karyawan pemiliknya, dan Superadmin menjaga tata kelola platform tanpa mengganggu privasi operasional gaji.

  * **Repositori & Deployment Privat:** Seluruh kode sumber tersimpan aman di repositori privat dan terpublikasi otomatis melalui *cloud hosting*.

## Slide 8: Dampak Terukur & Live Demo

* **Headline:** Transformasi Efisiensi Penggajian & Coba Langsung Monerik

* **Bagian Kiri (Ringkasan Dampak *Before vs After*):**

  * Setup Perusahaan: $< 2$ **Menit** (Mandiri).

  * Waktu Proses Payroll & Rekap Bank: **Hemat** $75\%$ **Waktu** (dari 1–2 hari menjadi $< 15$ menit).

  * Transparansi & Keamanan: $100\%$ **tercatat di Audit Log** & $0\%$ **risiko salah kirim slip**.

* **Bagian Kanan (Live Demo):**

  * *Screenshot* kualitas tinggi: *Landing Page*, *Dashboard Superadmin*, *Analitik Perusahaan*, & *Slip Gaji Digital*.

  * **QR Code** & **Tautan Website Live** untuk simulasi langsung.