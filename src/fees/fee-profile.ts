import { EasyEquitiesFeeSchedule, type EasyEquitiesWallet } from "./easyequities-fee-schedule.ts";
import type { TariffResult } from "./easyequities-tariff.ts";
import { z } from "zod";
import { MAX_FEE_RATE_PERCENT, isAmount, isFeeRate } from "../portfolio/rules.ts";
import { FeeUnavailableError, type FeeSchedule } from "./fee-schedule.ts";
import { StandardFeeSchedule } from "./standard-fee-schedule.ts";

export type FeeProfileId = "standard" | "easyequities";

/**
 * The fee fields of a saved portfolio. Standard values live in their own fields so they survive a
 * profile switch. Legacy records may also carry `easyEquities.confirmedEtfs`; it is ignored.
 */
export type FeeProfileSettings = {
  feeProfile?: FeeProfileId;
  buyFee?: number;
  buyMinimum?: number;
  sellFee?: number;
  sellMinimum?: number;
  easyEquities?: { wallet?: EasyEquitiesWallet };
};

/** Legacy records have no profile and load as Standard. */
export const selectedProfile = (settings: FeeProfileSettings): FeeProfileId =>
  settings.feeProfile ?? "standard";

/** Whether the user's own buy and sell rate fields apply to the selected profile. */
export const showsStandardFeeFields = (settings: FeeProfileSettings): boolean =>
  selectedProfile(settings) === "standard";

export function profileLabel(profile: FeeProfileId, tariff: TariffResult): string {
  return profile === "easyequities"
    ? `EasyEquities estimate, tariff ${tariff.ok ? tariff.tariff.version : "unavailable"}`
    : "Standard (your own rates)";
}

/** The one decoder for saved fee settings; a legacy `confirmedEtfs` field is dropped. */
const amount = z.custom<number>(isAmount);
const rate = z.custom<number>(isFeeRate);
export const feeProfileSettingsShape = {
  feeProfile: z.enum(["standard", "easyequities"]).optional(),
  buyFee: rate.optional(),
  buyMinimum: amount.optional(),
  sellFee: rate.optional(),
  sellMinimum: amount.optional(),
  easyEquities: z
    .object({
      wallet: z.enum(["ZAR", "TFSA"]).optional(),
      confirmedEtfs: z.array(z.string()).optional(),
    })
    .transform(({ wallet }) => ({ wallet }))
    .optional(),
};

/** A profile that cannot price offers an explicit switch; nothing falls back silently. */
export const offersStandardSwitch = (settings: FeeProfileSettings, error: unknown): boolean =>
  error instanceof FeeUnavailableError && selectedProfile(settings) === "easyequities";

export type PricingCheck =
  | { ok: true; schedule: FeeSchedule }
  | { ok: false; message: string; offerStandardSwitch: boolean };

function buildSchedule(
  settings: FeeProfileSettings,
  tariff: TariffResult,
): { schedule: FeeSchedule } | { reason: string } {
  if (selectedProfile(settings) === "easyequities") {
    if (!tariff.ok)
      return {
        reason: `The EasyEquities tariff snapshot is invalid and cannot price trades: ${tariff.errors.join(" ")}`,
      };
    return {
      schedule: new EasyEquitiesFeeSchedule(tariff, { wallet: settings.easyEquities?.wallet }),
    };
  }
  const { buyFee, buyMinimum, sellFee, sellMinimum } = settings;
  if (![buyFee, buyMinimum, sellFee, sellMinimum].every((value) => value !== undefined))
    return {
      reason:
        "Enter your buy and sell fee rates and minimums before analysing; no fee defaults are assumed.",
    };
  if (!isFeeRate(buyFee) || !isFeeRate(sellFee) || !isAmount(buyMinimum) || !isAmount(sellMinimum))
    return {
      reason: `Fee rates must be between 0 and ${MAX_FEE_RATE_PERCENT}%, and fee minimums must be a non-negative amount within the supported limit.`,
    };
  return {
    schedule: new StandardFeeSchedule(
      { ratePercent: buyFee!, minimumZar: buyMinimum! },
      { ratePercent: sellFee!, minimumZar: sellMinimum! },
    ),
  };
}

/** Reasons any of these tickers cannot be priced, found before any market-data request. */
function pricingBlockers(schedule: FeeSchedule, tickers: string[]): string[] {
  const reasons = new Set<string>();
  for (const ticker of tickers)
    for (const side of ["buy", "sell"] as const) {
      const quote = schedule.quote({ side, ticker, currency: "ZAR", grossCents: 1 });
      if (quote.status === "unavailable") reasons.add(quote.reason);
    }
  return [...reasons];
}

/** Whether the selected profile can price these tickers; if not, why and whether to offer Standard. */
export function checkPricing(
  settings: FeeProfileSettings,
  tariff: TariffResult,
  tickers: string[],
): PricingCheck {
  const built = buildSchedule(settings, tariff);
  const blockers = "schedule" in built ? pricingBlockers(built.schedule, tickers) : [built.reason];
  if ("schedule" in built && !blockers.length) return { ok: true, schedule: built.schedule };
  const easyEquities = selectedProfile(settings) === "easyequities";
  return {
    ok: false,
    offerStandardSwitch: easyEquities,
    message: easyEquities
      ? `Trades cannot be priced with the EasyEquities estimate: ${blockers.join(" ")}`
      : blockers.join(" "),
  };
}
