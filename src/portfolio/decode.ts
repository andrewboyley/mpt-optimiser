import { z } from "zod";
import type { Valid } from "./holdings.ts";
import { LEGACY_CURRENCY, legacySymbol } from "./legacy-migration.ts";
import { fromPerCurrency, type PerCurrencyRecord } from "./migrate.ts";
import {
  MAX_HOLDINGS,
  isAmountIn,
  isAmount,
  isCurrency,
  isFeeRate,
  isWalletName,
} from "./rules.ts";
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
const fees = z.object(feeProfileSettingsShape);

const wallet = z
  .object({
    id: z.string().min(1).max(64),
    name: z.custom<string>(isWalletName),
    currency,
    amount,
    fees,
    holdings: z.array(holding),
  })
  .refine((w) => isAmountIn(w.amount, w.currency))
  .refine((w) => w.holdings.every((h) => h.currency === w.currency))
  .refine((w) => unique(w.holdings.map((h) => h.ticker)));

/** The saved shape: accounts that own their holdings. The same symbol may sit in two wallets. */
const current = z
  .object({
    homeCurrency: currency.optional(),
    wallets: z
      .array(wallet)
      .min(1)
      .refine((list) => unique(list.map((w) => w.id)))
      .refine((list) => unique(list.map((w) => w.name.toLowerCase()))),
  })
  .refine((p) => p.wallets.reduce((n, w) => n + w.holdings.length, 0) <= MAX_HOLDINGS);

/** The record before wallet accounts; its `fees` may lack a currency, which then has zero fees. */
const perCurrency = z.object({
  holdings: z
    .array(holding)
    .max(MAX_HOLDINGS)
    .refine((list) => unique(list.map((h) => h.ticker))),
  wallets: z
    .array(z.object({ currency, amount }))
    .min(1)
    .refine((list) => unique(list.map((w) => w.currency))),
  fees: z.record(currency, fees),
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

/** Earlier JSE data becomes the per-currency record: bare tickers get their symbol, cash and fees become ZAR's. */
function fromEarlier(data: z.infer<typeof earlier>): PerCurrencyRecord {
  const { cash, addedCash, cashToInvest, buyFee, buyMinimum, sellFee, sellMinimum } = data;
  return {
    holdings: data.holdings.map((h) => ({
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

/**
 * Decodes an unknown stored value; a malformed record is rejected, never repaired. Older records are
 * migrated in a chain: earlier JSE record, then per-currency record, then wallet accounts.
 */
export function decodePortfolio(stored: unknown): Valid<Portfolio> {
  const invalid = { ok: false, message: "Invalid saved portfolio" } as const;
  if (stored && typeof stored === "object" && "wallets" in stored) {
    if ("holdings" in stored) {
      const result = perCurrency.safeParse(stored);
      return result.success ? { ok: true, value: fromPerCurrency(result.data) } : invalid;
    }
    const result = current.safeParse(stored);
    if (!result.success) return invalid;
    const { wallets, homeCurrency } = result.data;
    return { ok: true, value: { homeCurrency: homeCurrency ?? wallets[0].currency, wallets } };
  }
  const result = earlier.safeParse(stored);
  return result.success ? { ok: true, value: fromPerCurrency(fromEarlier(result.data)) } : invalid;
}
