# Supabase Edge Functions — Monerik

## `create-employee-account`
Membuat akun login portal karyawan secara aman oleh `company_admin` (memanggil `auth.admin.createUser`, mengisi `profiles`, dan menautkan `employees.profile_id` dengan rollback otomatis jika gagal).

### Prasyarat
- Supabase CLI sudah terpasang dan login (`supabase login`).
- Proyek sudah tertaut (`supabase link --project-ref <PROJECT_REF>`).
- Variabel bawaan Supabase Edge Runtime (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) otomatis tersedia di server Supabase tanpa perlu ditaruh di kode Angular.

### Perintah Deploy
```bash
supabase functions deploy create-employee-account
```
