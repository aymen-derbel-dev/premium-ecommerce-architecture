import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Resolves the ISO 4217 minor-unit decimal places for a given currency code
 * using Intl.NumberFormat (e.g., 3 for TND, 2 for USD/EUR, 0 for JPY).
 * Returns null when currency is unselected.
 */
export function getCurrencyDecimals(currency?: string | null): number | null {
  if (!currency) return null;
  try {
    const resolved = new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions();
    return resolved.maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Converts integer minor units to a plain decimal string (e.g. for JSON-LD).
 * Returns null when no currency is configured so callers never invent a divisor.
 */
export function formatDecimalPrice(amountMinor: number, currency?: string | null): string | null {
  const decimals = getCurrencyDecimals(currency);
  if (decimals === null || !currency) {
    return null;
  }
  const divisor = 10 ** decimals;
  return (amountMinor / divisor).toFixed(decimals);
}

/**
 * Formats integer minor currency units for UI display.
 * When no currency code is configured (null/empty), returns an explicit
 * unconfigured label without assuming a currency or divisor.
 */
export function formatPrice(
  amountMinor: number,
  currency?: string | null,
  locale = "en-US"
): string {
  const decimals = getCurrencyDecimals(currency);
  if (decimals === null || !currency) {
    return "Currency unselected";
  }

  const divisor = 10 ** decimals;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amountMinor / divisor);
}
