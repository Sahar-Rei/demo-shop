const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatMoney = (cents: number): string => formatter.format(cents / 100);

/** Parses "12", "12.5" or "12.50" into cents without floating point drift. */
export function parseMoneyToCents(input: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export const centsToInput = (cents: number): string => (cents / 100).toFixed(2);
