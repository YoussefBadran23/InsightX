import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { useHydrated, isHydrated } from '@/lib/hydration';

// Static exchange rates relative to USD (Base 1.0)
// This enables dynamic front-end conversion and formatting globally.
export const EXCHANGE_RATES: Record<string, number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
  SAR: 3.75,
  AED: 3.67,
  EGP: 47.0,
  KWD: 0.31,
  QAR: 3.64,
  BHD: 0.38,
  OMR: 0.38,
  JOD: 0.71,
  TRY: 32.0,
  BRL: 5.15,
  JPY: 155.0,
  CNY: 7.23,
};

function formatWith(
  value: number,
  compact: boolean,
  currencyCode: string,
  locale: string,
  fractionDigits?: number,
): string {
  const exchangeRate = EXCHANGE_RATES[currencyCode] || 1.0;
  const converted = value * exchangeRate;
  const maxFrac = fractionDigits ?? (compact ? 1 : 2);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      notation: compact ? 'compact' : 'standard',
      // Pin minimumFractionDigits for compact notation. Node's ICU (SSR) and the
      // browser's ICU disagree on the *default* here — the server renders "$0.0"
      // while the browser renders "$0", which trips a React hydration mismatch.
      // Forcing the minimum makes both environments emit identical text.
      ...(compact ? { minimumFractionDigits: 0 } : {}),
      maximumFractionDigits: maxFrac,
    }).format(converted);
  } catch {
    return `${converted.toFixed(2)} ${currencyCode}`;
  }
}

export function useCurrency() {
  // Hydration gate: the server formats with the store defaults (USD / 'en').
  // The hydration render must produce the exact same text, so we hold the
  // defaults until React confirms hydration, then re-render with the user's
  // real preferred currency (see lib/hydration.ts).
  const hydrated = useHydrated();
  const user = useAuthStore((s) => s.user);
  const language = useUiStore((s) => s.language);

  const currencyCode = (hydrated && user?.preferred_currency) || 'USD';
  const locale = hydrated && language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  const exchangeRate = EXCHANGE_RATES[currencyCode] || 1.0;

  /**
   * Converts a base USD value to the user's preferred currency.
   */
  const convertMoney = (value: number): number => {
    return value * exchangeRate;
  };

  /**
   * Converts and formats a base USD value into the user's preferred currency string.
   * `fractionDigits` overrides the default precision (compact: 1, standard: 2).
   */
  const formatMoneyHook = (value: number, compact = false, fractionDigits?: number): string => {
    return formatWith(value, compact, currencyCode, locale, fractionDigits);
  };

  return { currencyCode, exchangeRate, convertMoney, formatMoney: formatMoneyHook };
}

/**
 * Standalone pure function for formatting money outside of React components.
 * Automatically fetches the current state from the Zustand stores.
 *
 * Hydration note: until the app has hydrated (see lib/hydration.ts) this
 * formats with the same defaults the server used (USD / 'en') so SSR-visible
 * call sites can't produce a hydration mismatch. Components re-render with
 * the real currency as soon as their data/query state changes post-mount.
 */
export function formatMoney(value: number, compact = false, fractionDigits?: number): string {
  const hydrated = isHydrated();
  const user = hydrated ? useAuthStore.getState().user : null;
  const language = hydrated ? useUiStore.getState().language : 'en';

  const currencyCode = user?.preferred_currency || 'USD';
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  return formatWith(value, compact, currencyCode, locale, fractionDigits);
}
