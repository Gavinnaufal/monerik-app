Skema awal Monerik (8 tabel inti: companies, profiles, departments, employees, payroll_runs, payroll_items, reimbursements, audit_logs) dijalankan manual melalui Supabase SQL Editor pada Fase 2.
Baseline Fase 2 tersebut juga mencakup pengaktifan RLS + helper get_my_company_id()/get_my_role(), trigger trg_audit_employee_payroll, 3 fungsi RPC awal (register_company, generate_payroll_run, mark_payroll_paid), serta bucket storage privat receipts.
Karena eksekusi awal dilakukan langsung di dashboard tanpa CLI migration, file ini berfungsi sebagai penanda baseline agar riwayat skema tetap terdokumentasi di repositori.
Semua perubahan skema database setelah Fase 2 wajib ditulis sebagai file SQL baru bernomor berurutan (0002_..., 0003_..., dst.) di folder supabase/migrations/.
Jangan mengedit file migrasi yang sudah dijalankan di database produksi; setiap koreksi lanjutan harus dibuat dalam file migrasi bernomor berikutnya.
