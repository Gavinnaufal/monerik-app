import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Metode HTTP tidak didukung. Gunakan POST.' }, 405);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse(
        { error: 'Konfigurasi server Supabase belum lengkap pada Edge Function.' },
        500,
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Token autentikasi tidak ditemukan.' }, 401);
    }

    // Verifikasi JWT pemanggil menggunakan anon client + header Authorization pemanggil
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user: callerUser },
      error: callerAuthError,
    } = await callerClient.auth.getUser();

    if (callerAuthError || !callerUser) {
      return jsonResponse({ error: 'Sesi pengguna tidak valid atau telah kedaluwarsa.' }, 401);
    }

    // Client service-role khusus di dalam Edge Function
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('id, company_id, role')
      .eq('id', callerUser.id)
      .maybeSingle();

    if (profileError || !callerProfile) {
      return jsonResponse({ error: 'Profil pemanggil tidak ditemukan.' }, 403);
    }

    if (callerProfile.role !== 'company_admin' || !callerProfile.company_id) {
      return jsonResponse(
        { error: 'Hanya Company Admin yang berhak membuat akun login karyawan.' },
        403,
      );
    }

    const { data: company, error: companyError } = await adminClient
      .from('companies')
      .select('id, status')
      .eq('id', callerProfile.company_id)
      .maybeSingle();

    if (companyError || !company || company.status !== 'active') {
      return jsonResponse(
        { error: 'Perusahaan tidak aktif atau sedang ditangguhkan (suspended).' },
        403,
      );
    }

    let payload: { employee_id?: unknown; email?: unknown; password?: unknown };
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: 'Payload JSON tidak valid.' }, 400);
    }

    const employeeId = typeof payload.employee_id === 'string' ? payload.employee_id.trim() : '';
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const password = typeof payload.password === 'string' ? payload.password : '';

    if (!employeeId) {
      return jsonResponse({ error: 'ID karyawan (employee_id) wajib diisi.' }, 400);
    }

    if (!email || !isValidEmail(email)) {
      return jsonResponse({ error: 'Format email karyawan tidak valid.' }, 400);
    }

    if (password.length < 8) {
      return jsonResponse({ error: 'Kata sandi sementara minimal 8 karakter.' }, 400);
    }

    const { data: employee, error: empError } = await adminClient
      .from('employees')
      .select('id, company_id, profile_id, full_name')
      .eq('id', employeeId)
      .maybeSingle();

    if (empError || !employee) {
      return jsonResponse({ error: 'Data karyawan tidak ditemukan.' }, 404);
    }

    if (employee.company_id !== callerProfile.company_id) {
      return jsonResponse(
        { error: 'Anda tidak memiliki akses ke karyawan perusahaan lain.' },
        403,
      );
    }

    if (employee.profile_id) {
      return jsonResponse(
        { error: 'Karyawan ini sudah memiliki akun login yang tertaut.' },
        409,
      );
    }

    const { data: createdAuth, error: createUserError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: employee.full_name,
      },
    });

    if (createUserError || !createdAuth?.user) {
      const rawMsg = (createUserError?.message ?? '').toLowerCase();
      const message = rawMsg.includes('already') || rawMsg.includes('registered')
        ? 'Email tersebut sudah terdaftar pada akun lain.'
        : createUserError?.message || 'Gagal membuat akun autentikasi karyawan.';
      return jsonResponse({ error: message }, 400);
    }

    const newUserId = createdAuth.user.id;

    const { error: insertProfileError } = await adminClient.from('profiles').insert({
      id: newUserId,
      company_id: employee.company_id,
      full_name: employee.full_name,
      email,
      role: 'employee',
    });

    if (insertProfileError) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return jsonResponse(
        { error: 'Gagal membuat baris profil karyawan. Akun autentikasi telah dibatalkan.' },
        500,
      );
    }

    const { data: updatedEmployee, error: updateEmpError } = await adminClient
      .from('employees')
      .update({ profile_id: newUserId })
      .eq('id', employee.id)
      .eq('company_id', employee.company_id)
      .is('profile_id', null)
      .select('id, profile_id')
      .maybeSingle();

    if (updateEmpError || !updatedEmployee) {
      await adminClient.from('profiles').delete().eq('id', newUserId);
      await adminClient.auth.admin.deleteUser(newUserId);
      return jsonResponse(
        { error: 'Gagal menautkan akun ke data karyawan. Perubahan telah dibatalkan.' },
        500,
      );
    }

    return jsonResponse(
      {
        user_id: newUserId,
        profile_id: newUserId,
        email,
      },
      200,
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan tak terduga pada Edge Function.';
    return jsonResponse({ error: message }, 500);
  }
});
