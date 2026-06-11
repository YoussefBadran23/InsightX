import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';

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

export function useCurrency() {
  const { user } = useAuthStore();
  const language = useUiStore((s) => s.language);
  
  // Default to USD if no user or no preferred currency
  const currencyCode = user?.preferred_currency || 'USD';
  const exchangeRate = EXCHANGE_RATES[currencyCode] || 1.0;

  /**
   * Converts a base USD value to the user's preferred currency.
   */
  const convertMoney = (value: number): number => {
    return value * exchangeRate;
  };

  /**
   * Converts and formats a base USD value into the user's preferred currency string.
   */
  const formatMoneyHook = (value: number, compact = false): string => {
    return formatMoney(value, compact);
  };

  return { currencyCode, exchangeRate, convertMoney, formatMoney: formatMoneyHook };
}

/**
 * Standalone pure function for formatting money outside of React components.
 * Automatically fetches the current state from the Zustand stores.
 */
export function formatMoney(value: number, compact = false): string {
  const user = useAuthStore.getState().user;
  const language = useUiStore.getState().language;
  
  const currencyCode = user?.preferred_currency || 'USD';
  const exchangeRate = EXCHANGE_RATES[currencyCode] || 1.0;
  const converted = value * exchangeRate;
  
  try {
    return new Intl.NumberFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
      style: 'currency',
      currency: currencyCode,
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : 2,
    }).format(converted);
  } catch {
    return `${converted.toFixed(2)} ${currencyCode}`;
  }
}
