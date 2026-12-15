import {
  EasyEquitiesFeeSchedule,
  type EasyEquitiesEligibility,
} from "./easyequities-fee-schedule.ts";
import type { TariffResult } from "./easyequities-tariff.ts";
import type { FeeSchedule } from "./fee-schedule.ts";
import { StandardFeeSchedule } from "./standard-fee-schedule.ts";

export type FeeProfileId = "standard" | "easyequities";

/** The fee fields of a saved portfolio. Standard values live in their own fields so they survive a profile switch. */
export type FeeProfileSettings = {
  feeProfile?: FeeProfileId;
  buyFee?: number;
  buyMinimum?: number;
  sellFee?: number;
  sellMinimum?: number;
  easyEquities?: EasyEquitiesEligibility;
};

const isAmount = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Legacy records have no profile and load as Standard. */
export const selectedProfile = (settings: FeeProfileSettings): FeeProfileId =>
  settings.feeProfile ?? "standard";

export function isValidFeeProfileSettings(saved: any): boolean {
  if (saved.feeProfile !== undefined && !["standard", "easyequities"].includes(saved.feeProfile))
    return false;
  const ee = saved.easyEquities;
  if (ee === undefined) return true;
  return (
    !!ee &&
    typeof ee === "object" &&
    (ee.wallet === undefined || ee.wallet === "ZAR" || ee.wallet === "TFSA") &&
    Array.isArray(ee.confirmedEtfs) &&
    ee.confirmedEtfs.every((ticker: unknown) => typeof ticker === "string")
  );
}

export type FeeScheduleChoice =
  | { ok: true; schedule: FeeSchedule }
  | { ok: false; reason: string; canSwitchToStandard: boolean };

/** Never falls back: a profile that cannot price returns a reason and the user decides. */
export function chooseFeeSchedule(
  settings: FeeProfileSettings,
  tariff: TariffResult,
): FeeScheduleChoice {
  if (selectedProfile(settings) === "easyequities") {
    const { wallet, confirmedEtfs = [] } = settings.easyEquities ?? {};
    if (!tariff.ok)
      return {
        ok: false,
        canSwitchToStandard: true,
        reason: `The EasyEquities tariff snapshot is invalid and cannot price trades: ${tariff.errors.join(" ")}`,
      };
    return { ok: true, schedule: new EasyEquitiesFeeSchedule(tariff, { wallet, confirmedEtfs }) };
  }
  const { buyFee, buyMinimum, sellFee, sellMinimum } = settings;
  if (![buyFee, buyMinimum, sellFee, sellMinimum].every(isAmount))
    return {
      ok: false,
      canSwitchToStandard: false,
      reason:
        "Enter your buy and sell fee rates and minimums before analysing; no fee defaults are assumed.",
    };
  return {
    ok: true,
    schedule: new StandardFeeSchedule(
      { ratePercent: buyFee!, minimumZar: buyMinimum! },
      { ratePercent: sellFee!, minimumZar: sellMinimum! },
    ),
  };
}

/** Reasons any of these tickers cannot be priced, found before any market-data request. */
export function pricingBlockers(schedule: FeeSchedule, tickers: string[]): string[] {
  const reasons = new Set<string>();
  for (const ticker of tickers)
    for (const side of ["buy", "sell"] as const) {
      const quote = schedule.quote({ side, ticker, currency: "ZAR", grossCents: 1 });
      if (quote.status === "unavailable") reasons.add(quote.reason);
    }
  return [...reasons];
}
