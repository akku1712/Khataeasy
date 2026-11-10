/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Monetary utilities strictly adhering to integer paise arithmetic.
 * 1 Rupee = 100 Paise.
 * Eliminates floating point rounding issues in financial ledgers and splits.
 */

/**
 * Converts a rupee input (number or string like "120.50") into integer paise.
 */
export function rupeesToPaise(rupees: number | string): number {
  if (typeof rupees === 'string') {
    const cleaned = rupees.trim().replace(/,/g, '');
    if (!cleaned || isNaN(Number(cleaned))) return 0;
    const parts = cleaned.split('.');
    const whole = parseInt(parts[0] || '0', 10);
    let fraction = 0;
    if (parts.length > 1) {
      const fracStr = (parts[1] + '00').slice(0, 2);
      fraction = parseInt(fracStr, 10);
    }
    const isNegative = whole < 0 || cleaned.startsWith('-');
    const total = Math.abs(whole) * 100 + fraction;
    return isNegative ? -total : total;
  }
  return Math.round(rupees * 100);
}

/**
 * Converts integer paise to a floating number of rupees for display math.
 */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/**
 * Formats integer paise into standard Indian currency string (e.g., ₹1,45,250 or ₹1,45,250.50).
 * Uses Indian numbering grouping (Lakhs and Crores).
 */
export function formatCurrency(paise: number, includeSign: boolean = false, forceDecimals: boolean = false): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupeesPart = Math.floor(absPaise / 100);
  const paisePart = absPaise % 100;

  // Indian number grouping formatting
  let s = rupeesPart.toString();
  let formattedRupees = '';

  if (s.length > 3) {
    const lastThree = s.slice(-3);
    const rest = s.slice(0, -3);
    formattedRupees = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  } else {
    formattedRupees = s;
  }

  let formatted = `₹${formattedRupees}`;
  if (forceDecimals || paisePart > 0) {
    formatted += `.${paisePart.toString().padStart(2, '0')}`;
  }

  if (isNegative) {
    return includeSign ? `- ${formatted}` : formatted;
  }
  return (includeSign && paise > 0) ? `+ ${formatted}` : formatted;
}

/**
 * Deterministically splits totalPaise among N members equally.
 * Any remainder paise is distributed sequentially to ensure sum(splits) === totalPaise exactly.
 */
export function splitPaiseEqually(totalPaise: number, memberCount: number): number[] {
  if (memberCount <= 0) return [];
  const baseShare = Math.floor(totalPaise / memberCount);
  const remainder = totalPaise % memberCount;

  return Array.from({ length: memberCount }, (_, i) => {
    return baseShare + (i < remainder ? 1 : 0);
  });
}

/**
 * Calculates percentage splits in integer paise deterministically.
 * Ensures the sum of splits equals totalPaise.
 */
export function splitPaiseByPercentages(totalPaise: number, percentages: number[]): number[] {
  let distributedPaise = 0;
  const splits = percentages.map((pct) => {
    const p = Math.floor((totalPaise * pct) / 100);
    distributedPaise += p;
    return p;
  });

  const diff = totalPaise - distributedPaise;
  if (diff > 0 && splits.length > 0) {
    splits[0] += diff; // allocate remainder paise to first payer
  }

  return splits;
}

/**
 * Validates whether sum of split amounts matches total expense amount.
 */
export function validateSplitSum(totalPaise: number, splitAmounts: number[]): boolean {
  const sum = splitAmounts.reduce((acc, curr) => acc + curr, 0);
  return sum === totalPaise;
}
