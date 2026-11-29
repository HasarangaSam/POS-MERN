/** Money is stored as integer cents everywhere. These are the only conversions the UI should use. */

const CURRENCY = 'LKR';
const LOCALE = 'en-LK';

const moneyFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
});

export function formatMoney(cents: number): string {
  return moneyFormatter.format(cents / 100);
}

/** Parse user input like "1,250.50" into integer cents. Returns null for invalid input. */
export function parseMoneyToCents(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole = '0', frac = ''] = cleaned.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}
