import { zeroFees, type FeeProfileSettings } from "../fees/fee-profile.ts";
import { newWallet, walletIdFor } from "./holdings.ts";
import type { Holding, Portfolio } from "./types.ts";

/** The record before wallet accounts: wallets per currency, top-level holdings, fees per currency. */
export type PerCurrencyRecord = {
  holdings: Holding[];
  wallets: { currency: string; amount: number }[];
  fees: Record<string, FeeProfileSettings>;
};

/**
 * One wallet per currency named with its code, holdings in the wallet of their currency and fees from
 * that currency's entry. A held currency without a wallet gets an empty one, as the old app did.
 */
export function fromPerCurrency(record: PerCurrencyRecord): Portfolio {
  const wallets = record.wallets.map(({ currency, amount }) => ({
    ...newWallet(walletIdFor(currency), currency, currency),
    amount,
    fees: record.fees[currency] ?? zeroFees(),
  }));
  for (const { currency } of record.holdings)
    if (!wallets.some((w) => w.currency === currency))
      wallets.push({
        ...newWallet(walletIdFor(currency), currency, currency),
        fees: record.fees[currency] ?? zeroFees(),
      });
  for (const holding of record.holdings)
    wallets.find((w) => w.currency === holding.currency)!.holdings.push(holding);
  return { homeCurrency: wallets[0].currency, wallets };
}
