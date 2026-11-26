import { formatDateId, formatPeriodId, formatRupiah, maskBankAccount } from './formatters';

describe('Monerik Indonesian formatters', () => {
  it('formats Rupiah amounts cleanly without decimals', () => {
    expect(formatRupiah(12500000)).toBe('Rp 12.500.000');
    expect(formatRupiah(385000, true)).toBe('+Rp 385.000');
    expect(formatRupiah(-1200000)).toBe('-Rp 1.200.000');
  });

  it('formats Indonesian dates and periods', () => {
    expect(formatDateId('2026-11-25T10:00:00Z')).toBe('25 Nov 2026');
    expect(formatPeriodId(11, 2026)).toBe('November 2026');
  });

  it('masks bank account numbers showing only last 4 digits', () => {
    expect(maskBankAccount('829044124821')).toBe('•••• •••• 4821');
    expect(maskBankAccount('4821')).toBe('•••• 4821');
  });
});
