/** Money is always an integer number of millimes (1 TND = 1000 millimes). */
export type Millimes = number;

export const MILLIMES_PER_TND = 1000;

export function assertMillimes(m: Millimes): Millimes {
  if (!Number.isSafeInteger(m) || m < 0) throw new RangeError(`Invalid millimes: ${m}`);
  return m;
}

export function tnd(amount: number): Millimes {
  return assertMillimes(Math.round(amount * MILLIMES_PER_TND));
}

/** "89.000 TND" — en locale, 3 decimals, thousands separated ("1,250.500 TND"). */
export function formatTND(m: Millimes): string {
  assertMillimes(m);
  const whole = Math.floor(m / MILLIMES_PER_TND).toLocaleString("en-US");
  const frac = String(m % MILLIMES_PER_TND).padStart(3, "0");
  return `${whole}.${frac} TND`;
}

/** floor(amount × bps / 10000). 1900 bps = 19%. */
export function applyBps(m: Millimes, bps: number): Millimes {
  assertMillimes(m);
  if (!Number.isInteger(bps) || bps < 0) throw new RangeError(`Invalid bps: ${bps}`);
  return Math.floor((m * bps) / 10000);
}

/** VAT already included in a VAT-inclusive price: m − m / (1 + rate). */
export function includedTax(m: Millimes, vatBps: number): Millimes {
  assertMillimes(m);
  // The rate comes from the tax setting (database JSON): fail closed rather than record a negative or NaN VAT.
  if (!Number.isInteger(vatBps) || vatBps < 0 || vatBps > 10000) throw new RangeError(`Invalid VAT rate: ${vatBps}`);
  return m - Math.round((m * 10000) / (10000 + vatBps));
}

export function sum(values: Millimes[]): Millimes {
  return values.reduce((a, b) => a + assertMillimes(b), 0);
}
