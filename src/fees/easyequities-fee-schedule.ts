import type { FeeOrder, FeeQuote, FeeSchedule } from "./fee-schedule.ts";
import { easyEquitiesFee } from "./easyequities-fee-math.ts";
import type { TariffResult } from "./easyequities-tariff.ts";

export type EasyEquitiesWallet = "ZAR" | "TFSA";

/** What the user has explicitly told us; eligibility is never inferred from a ticker. */
export type EasyEquitiesEligibility = {
  wallet?: EasyEquitiesWallet;
  /** Tickers the user confirmed are qualifying ETFs traded as standard market orders. */
  confirmedEtfs: string[];
};

/** Estimate for confirmed qualifying ETF market orders in one ZAR or TFSA wallet. */
export class EasyEquitiesFeeSchedule implements FeeSchedule {
  tariff: TariffResult;
  eligibility: EasyEquitiesEligibility;
  constructor(tariff: TariffResult, eligibility: EasyEquitiesEligibility) {
    this.tariff = tariff;
    this.eligibility = eligibility;
  }

  quote({ ticker, currency, grossCents }: FeeOrder): FeeQuote {
    if (!this.tariff.ok)
      return {
        status: "unavailable",
        reason: `The EasyEquities tariff snapshot is invalid (${this.tariff.errors.join(" ")})`,
      };
    const { wallet, confirmedEtfs } = this.eligibility;
    if (!wallet || !this.tariff.tariff.wallets.includes(wallet))
      return {
        status: "unavailable",
        reason: "Choose the single ZAR or TFSA wallet these orders will use.",
      };
    if (currency !== "ZAR")
      return { status: "unavailable", reason: "Only ZAR-denominated orders are supported." };
    if (!confirmedEtfs.includes(ticker))
      return {
        status: "unavailable",
        reason: `${ticker} is not confirmed as a qualifying EasyEquities ETF.`,
      };
    const { totalCents } = easyEquitiesFee(BigInt(grossCents), this.tariff.tariff.rates);
    return { status: "quoted", feeCents: Number(totalCents) };
  }
}
