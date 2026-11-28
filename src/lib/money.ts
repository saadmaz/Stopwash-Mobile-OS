/** Money is integer LKR cents end to end, as in the API. */
const fmt = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatCents(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  return `${sign}LKR ${fmt.format(Math.abs(cents) / 100)}`;
}

/** Parses what a person types ("1,250", "1250.5") into cents; null when it is not a valid amount. */
export function parseAmount(input: string): number | null {
  const clean = input.replace(/[,\s]/g, '').replace(/^LKR/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [whole = '0', frac = ''] = clean.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}
