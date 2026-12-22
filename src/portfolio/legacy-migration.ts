import { z } from "zod";
import { feeProfileSettingsShape } from "../fees/fee-profile.ts";
import { isSymbol } from "../market/symbol.ts";
import type { PerCurrencyRecord } from "./migrate.ts";
import { MAX_HOLDINGS, isAmount } from "./rules.ts";

/** Pre-single-portfolio browser records (one per wallet). Migration data, not portfolio logic. */
export const LEGACY_KEYS = ["portfolio-ZAR", "portfolio-TFSA"];

export const LEGACY_RESET_PROMPT =
  "Earlier ZAR and TFSA browser records will be permanently deleted. Continue with one empty portfolio?";

/** Every earlier saved portfolio and ticker,value CSV is JSE data in rand. */
export const LEGACY_CURRENCY = "ZAR";
/** A bare earlier ticker becomes its Yahoo JSE symbol. */
export const legacySymbol = (ticker: string) => (ticker.endsWith(".JO") ? ticker : `${ticker}.JO`);

const amount = z.custom<number>(isAmount);
const unique = (keys: string[]) => new Set(keys).size === keys.length;

/** The record before wallets: bare tickers, one cash amount and one fee set, including the v1 cash fields. */
const earlier = z.looseObject({
  holdings: z
    .array(z.object({ ticker: z.string().refine((v) => isSymbol(v)), value: amount }))
    .max(MAX_HOLDINGS)
    .refine((list) => unique(list.map((h) => h.ticker))),
  cashToInvest: amount.optional(),
  cash: amount.optional(),
  addedCash: amount.optional(),
  ...feeProfileSettingsShape,
});

/** First step of the migration chain: that data is JSE data, so cash and fees become the ZAR wallet's. */
export function decodeEarlier(stored: unknown): PerCurrencyRecord | undefined {
  const result = earlier.safeParse(stored);
  if (!result.success) return undefined;
  const { cash, addedCash, cashToInvest, buyFee, buyMinimum, sellFee, sellMinimum } = result.data;
  return {
    holdings: result.data.holdings.map((h) => ({
      ticker: legacySymbol(h.ticker),
      value: h.value,
      currency: LEGACY_CURRENCY,
    })),
    wallets: [
      { currency: LEGACY_CURRENCY, amount: cashToInvest ?? (cash ?? 0) + (addedCash ?? 0) },
    ],
    fees: { [LEGACY_CURRENCY]: { buyFee, buyMinimum, sellFee, sellMinimum } },
  };
}
