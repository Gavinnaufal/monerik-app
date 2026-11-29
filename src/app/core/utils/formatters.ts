const MONTHS_ID_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const MONTHS_ID_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Formats an integer/number into standard Monerik Indonesian Rupiah string:
 * e.g. `Rp 12.500.000`, `-Rp 1.200.000`, or `+Rp 385.000` when `withPlusSign` is true.
 */
export function formatRupiah(amount: number, withPlusSign = false): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(safe));

  if (safe < 0) {
    return `-Rp ${absFormatted}`;
  }
  if (safe > 0 && withPlusSign) {
    return `+Rp ${absFormatted}`;
  }
  return `Rp ${absFormatted}`;
}

/**
 * Extracts non-negative integer Rupiah amount from a formatted or raw string
 * (e.g. `"Rp 12.500.000"` or `"12500000"` -> `12500000`).
 */
export function parseRupiahDigits(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  }
  const digits = String(raw ?? '').replace(/\D+/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits.slice(0, 15), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Formats ISO date string into Indonesian 3-letter month format: `25 Nov 2026`.
 */
export function formatDateId(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_ID_SHORT[date.getMonth()] ?? '';
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats ISO timestamp into Indonesian date + WIB time: `25 Nov 2026 · 16:40 WIB`.
 */
export function formatDateTimeWib(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${formatDateId(date)} · ${hours}:${mins} WIB`;
}

/**
 * Formats month (1..12) and year into `November 2026`.
 */
export function formatPeriodId(month: number, year: number): string {
  const name = MONTHS_ID_FULL[month - 1] ?? `Bulan ${month}`;
  return `${name} ${year}`;
}

/**
 * Masks sensitive bank account number showing only last 4 digits: `•••• •••• 4821`.
 */
export function maskBankAccount(accountNumber: string | null | undefined): string {
  const raw = (accountNumber ?? '').replace(/\s+/g, '');
  if (!raw) return '•••• 0000';
  const last4 = raw.slice(-4);
  return raw.length > 6 ? `•••• •••• ${last4}` : `•••• ${last4}`;
}

/**
 * Extracts 1-2 uppercase initials from a person or company name.
 */
export function getInitials(name: string | null | undefined, fallback = 'MN'): string {
  const cleaned = (name ?? '').trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/);
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
