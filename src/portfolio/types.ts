import type { FeeProfileSettings } from "../fees/fee-profile.ts";

export type Holding = {
  /** The full provider symbol, e.g. VOD.L, AAPL, BTC-USD. */
  ticker: string;
  value: number;
  /** Always the currency of the wallet that holds it. */
  currency: string;
  /** What the provider confirmed when the holding was added. */
  exchange?: string;
  type?: string;
};
/** A broker-account-like wallet: its cash, its own fees and its own holdings. Money never moves between wallets. */
export type Wallet = {
  /** Stable across renames; never shown. */
  id: string;
  /** Unique ignoring case; defaults to the currency code. */
  name: string;
  currency: string;
  /** Cash to invest, in `currency`. */
  amount: number;
  fees: FeeProfileSettings;
  holdings: Holding[];
};
export type Portfolio = {
  /** The currency the weights and plan-wide figures are valued in. */
  homeCurrency: string;
  wallets: Wallet[];
};
