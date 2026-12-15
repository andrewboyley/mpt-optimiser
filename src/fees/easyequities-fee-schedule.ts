import type { FeeOrder, FeeQuote, FeeSchedule } from "./fee-schedule.ts";
import { easyEquitiesFee } from "./easyequities-fee-math.ts";
import type { TariffResult } from "./easyequities-tariff.ts";

export const EASYEQUITIES_WALLETS = ["ZAR", "TFSA"] as const;
export type EasyEquitiesWallet = (typeof EASYEQUITIES_WALLETS)[number];

/** Estimate for standard market orders in one ZAR or TFSA wallet; every holding is assumed to qualify. */
export class EasyEquitiesFeeSchedule implements FeeSchedule {
  tariff: TariffResult;
  settings: { wallet?: EasyEquitiesWallet };
  constructor(tariff: TariffResult, settings: { wallet?: EasyEquitiesWallet }) {
    this.tariff = tariff;
    this.settings = settings;
  }

  quote({ currency, grossCents }: FeeOrder): FeeQuote {
    if (!this.tariff.ok)
      return {
        status: "unavailable",
        reason: `The EasyEquities tariff snapshot is invalid (${this.tariff.errors.join(" ")})`,
      };
    const { wallet } = this.settings;
    if (!wallet || !this.tariff.tariff.wallets.includes(wallet))
      return {
        status: "unavailable",
        reason: "Choose the single ZAR or TFSA wallet these orders will use.",
      };
    if (currency !== "ZAR")
      return { status: "unavailable", reason: "Only ZAR-denominated orders are supported." };
    const { totalCents } = easyEquitiesFee(BigInt(grossCents), this.tariff.tariff.rates);
    return { status: "quoted", feeCents: Number(totalCents) };
  }
}
