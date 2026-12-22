import { minorDigits, toMinor, fromMinor } from "../fees/money.ts";

export const MAX_HOLDINGS = 500;
export const MAX_CSV_CHARS = 100_000;
export const MAX_WALLET_NAME = 40;
/** A percentage fee rate cannot exceed the whole trade. */
export const MAX_FEE_RATE_PERCENT = 100;
/** One sanity cap for every currency, in major units. */
export const MAX_AMOUNT = 1e12;

const KNOWN_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
/** An ISO currency the browser knows; this also keeps crypto out of wallets and holdings. */
export const isCurrency = (value: unknown): value is string =>
  typeof value === "string" && KNOWN_CURRENCIES.has(value);

/** The one rule for a money amount or a fee minimum: finite, never negative, within the cap. */
export const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_AMOUNT;

/** An amount that is also exact in the currency's own minor unit. */
export const isAmountIn = (value: unknown, currency: string): value is number => {
  if (!isAmount(value)) return false;
  try {
    return fromMinor(toMinor(value, currency), currency) === value;
  } catch {
    return false;
  }
};

export const isFeeRate = (value: unknown): value is number =>
  isAmount(value) && value <= MAX_FEE_RATE_PERCENT;

export const AMOUNT_HINT = "Enter the value like 1234.50.";

// Digits, optionally grouped in threes by spaces (space, no-break space, narrow no-break space), then one . or , decimal point.
const DECIMAL = /^(\d{1,3}(?:[ \u00A0\u202F]\d{3})+|\d+)(?:[.,](\d*))?$/;

/**
 * The one reader for typed or imported numbers. A dot or a comma is the decimal point and spaces group
 * thousands. Text that mixes dot and comma ("1,234.50", "1.234,50"), a comma followed by exactly three
 * digits ("1,234"), a sign, an exponent or a currency prefix ("R8000") is refused, never reinterpreted.
 */
export const parseDecimal = (text: string, maxDecimals = 2): number | undefined => {
  const match = DECIMAL.exec(text.trim());
  if (!match) return undefined;
  const [, whole, fraction = ""] = match;
  if (fraction.length > maxDecimals || (text.includes(",") && fraction.length === 3))
    return undefined;
  return Number(`${whole.replace(/\s/g, "")}.${fraction || "0"}`);
};

/** A money amount: `parseDecimal` with the currency's decimals (up to 3 while the currency is unknown), within the cap. */
export const parseAmount = (text: string, currency?: string): number | undefined => {
  const value = parseDecimal(text, currency ? minorDigits(currency) : 3);
  return isAmount(value) ? value : undefined;
};

/** A stored or typed wallet name: already trimmed, 1 to 40 characters. */
export const isWalletName = (value: unknown): value is string =>
  typeof value === "string" &&
  value === value.trim() &&
  value.length > 0 &&
  value.length <= MAX_WALLET_NAME;
export const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
