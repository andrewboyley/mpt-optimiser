import type { FeeProfileSettings } from "../fees/fee-profile.ts";

export type Holding = {
  /** The full provider symbol, e.g. NPN.JO, AAPL, BTC-USD. */
  ticker: string;
  value: number;
  currency: string;
  /** What the provider confirmed when the holding was added. */
  exchange?: string;
  type?: string;
};
export type Wallet = { currency: string; amount: number };
export type Portfolio = {
  holdings: Holding[];
  wallets: Wallet[];
  /** Fee settings for each currency in use. */
  fees: Record<string, FeeProfileSettings>;
};
