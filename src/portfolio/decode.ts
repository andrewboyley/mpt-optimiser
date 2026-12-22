import { z } from "zod";
import type { Valid } from "./holdings.ts";
import { settle } from "./holdings.ts";
import { LEGACY_CURRENCY, legacySymbol } from "./legacy-migration.ts";
import { MAX_HOLDINGS, isAmountIn, isAmount, isCurrency, isFeeRate } from "./rules.ts";
import type { Portfolio } from "./types.ts";
import { feeProfileSettingsShape } from "../fees/fee-profile.ts";
import { isSymbol } from "../market/symbol.ts";

const amount = z.custom<number>(isAmount);
const currency = z.custom<string>(isCurrency);
const symbol = z.custom<string>(isSymbol);
const holding = z
  .object({
    ticker: symbol,
    value: amount,
    currency,
    exchange: z.string().optional(),
    type: z.string().optional(),
  })
  .refine((h) => isAmountIn(h.value, h.currency));
const unique = (keys: string[]) => new Set(keys).size === keys.length;
const fees = z.record(
  currency,
  z.object({
    buyFee: z.custom<number>(isFeeRate).default(0),
    buyMinimum: amount.default(0),
    sellFee: z.custom<number>(isFeeRate).default(0),
    sellMinimum: amount.default(0),
  }),
);

const current = z.object({
  holdings: z
    .array(holding)
    .max(MAX_HOLDINGS)
    .refine((list) => unique(list.map((h) => h.ticker))),
  wallets: z
    .array(z.object({ currency, amount }))
    .min(1)
    .refine((list) => unique(list.map((w) => w.currency))),
  fees,
});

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

/** Decodes an unknown stored value; a malformed record is rejected, never repaired. */
export function decodePortfolio(stored: unknown): Valid<Portfolio> {
  const invalid = { ok: false, message: "Invalid saved portfolio" } as const;
  if (stored && typeof stored === "object" && "wallets" in stored) {
    const result = current.safeParse(stored);
    return result.success ? { ok: true, value: settle(result.data) } : invalid;
  }
  const result = earlier.safeParse(stored);
  if (!result.success) return invalid;
  const { cash, addedCash, cashToInvest, buyFee, buyMinimum, sellFee, sellMinimum } = result.data;
  const migrated: Portfolio = {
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
  return { ok: true, value: settle(migrated) };
}
