import type { Wallet } from "./portfolio/types.ts";

/** The wallet a new portfolio starts with; the only place a default currency is named. */
export const DEFAULT_WALLET: Wallet = { currency: "ZAR", amount: 0 };
