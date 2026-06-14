import { formatMoney } from '@/lib/currency';

// Shared layout constants for the 39 analytics widgets.
//
// Single source of truth for the universal layout rules:
//  - drill-down tables display at most TOP_N rows (CSV exports stay full)
//  - charts get standard margins instead of per-widget hardcoded ones
//  - Y-axis width is computed from the actual labels so long category names
//    or formatted money ticks are never clipped and short ones don't waste
//    horizontal space.

export const TOP_N = 10;

/** Display cap for drill-down tables. CSV exports must NOT use this. */
export function topSlice<T>(rows: T[] | undefined | null): T[] {
  return (rows ?? []).slice(0, TOP_N);
}

export const CHART_MARGINS = {
  /** Charts on the dashboard card face. */
  card: { top: 8, right: 12, bottom: 0, left: 8 },
  /** Charts inside drill-down drawers (a bit more breathing room). */
  drawer: { top: 10, right: 16, bottom: 4, left: 8 },
} as const;

/**
 * Estimated pixel width for a Recharts <YAxis> based on its rendered labels.
 * Recharts cannot auto-size the axis, so a fixed `width` is required — this
 * derives it from the longest label instead of hardcoding 38/45/60.
 *
 * ~6.5px per character at the 10-11px tick font, plus padding for the tick
 * line. Clamped so a pathological label can't eat the whole chart.
 */
export function yAxisWidth(
  labels: ReadonlyArray<string | number | undefined | null>,
  extra = 14,
): number {
  let maxLen = 0;
  for (const l of labels) {
    const s = l == null ? '' : String(l);
    if (s.length > maxLen) maxLen = s.length;
  }
  return Math.round(Math.min(130, Math.max(36, maxLen * 6.5 + extra)));
}

/**
 * Axis width for money-formatted ticks (`formatMoney(v, true)`).
 * Currency-aware: "EGP 2.8M" needs ~60px while "$2.8M" fits in ~45px — a
 * hardcoded width clips the longer prefixes (the "P 2.8M" bug). The longest
 * tick is approximately the formatted maximum of the series.
 */
export function moneyAxisWidth(
  values: ReadonlyArray<number | undefined | null>,
): number {
  let max = 0;
  for (const v of values) {
    const a = Math.abs(Number(v) || 0);
    if (a > max) max = a;
  }
  return yAxisWidth([formatMoney(max, true)], 12);
}
