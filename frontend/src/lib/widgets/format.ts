// ─────────────────────────────────────────────────────────────────────────────
// Shared guard formatters for dashboard widgets.
//
// Live module output (analysis_results_cache.result_json) routinely omits
// optional fields, so widgets must never call .toFixed()/.toLocaleString()
// on a raw value. These helpers return an em-dash for null/undefined/NaN.
// ─────────────────────────────────────────────────────────────────────────────
import { formatMoney } from '@/lib/currency';

export const DASH = '—';

function isNum(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

/** Plain number with thousands separators; "—" when absent. */
export function num(x: unknown, digits = 0): string {
  if (!isNum(x)) return DASH;
  return x.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Percentage with a trailing %; "—" when absent. */
export function pct(x: unknown, digits = 1): string {
  if (!isNum(x)) return DASH;
  return `${x.toFixed(digits)}%`;
}

/** Currency via the global formatMoney; "—" when absent. */
export function money(x: unknown, compact = false): string {
  if (!isNum(x)) return DASH;
  return formatMoney(x, compact);
}

/** Coerce to a finite number or null (for chart inputs / derived math). */
export function asNum(x: unknown): number | null {
  return isNum(x) ? x : null;
}
