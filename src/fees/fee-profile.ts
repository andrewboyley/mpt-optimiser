import { z } from "zod";
import { MAX_FEE_RATE_PERCENT, isAmount, isFeeRate } from "../portfolio/rules.ts";
import type { FeeSchedule } from "./fee-schedule.ts";
import { StandardFeeSchedule } from "./standard-fee-schedule.ts";

/** Add an id here and a builder in `builders` to register another profile. */
export type FeeProfileId = "standard";

/** The fee fields of a saved portfolio: the user's own rates and minimums. */
export type FeeProfileSettings = {
  buyFee?: number;
  buyMinimum?: number;
  sellFee?: number;
  sellMinimum?: number;
};

/** Saved records carry no profile choice; every record uses Standard. */
export const selectedProfile = (_settings: FeeProfileSettings): FeeProfileId => "standard";

const amount = z.custom<number>(isAmount);
const rate = z.custom<number>(isFeeRate);
/** The one decoder for saved fee settings. */
export const feeProfileSettingsShape = {
  buyFee: rate.optional(),
  buyMinimum: amount.optional(),
  sellFee: rate.optional(),
  sellMinimum: amount.optional(),
};

export type PricingCheck = { ok: true; schedule: FeeSchedule } | { ok: false; message: string };

type Built = { schedule: FeeSchedule } | { reason: string };

function buildStandard({ buyFee, buyMinimum, sellFee, sellMinimum }: FeeProfileSettings): Built {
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

const builders: Record<FeeProfileId, (settings: FeeProfileSettings) => Built> = {
  standard: buildStandard,
};

/** Reasons any of these tickers cannot be priced, found before any market-data request. */
function pricingBlockers(schedule: FeeSchedule, tickers: string[]): string[] {
  const reasons = new Set<string>();
  for (const ticker of tickers)
    for (const side of ["buy", "sell"] as const) {
      const quote = schedule.quote({
        side,
        ticker,
        currency: "ZAR",
        grossCents: 1,
      });
      if (quote.status === "unavailable") reasons.add(quote.reason);
    }
  return [...reasons];
}

/** Whether the selected profile can price these tickers; if not, why. */
export function checkPricing(settings: FeeProfileSettings, tickers: string[]): PricingCheck {
  const built = builders[selectedProfile(settings)](settings);
  const blockers = "schedule" in built ? pricingBlockers(built.schedule, tickers) : [built.reason];
  if ("schedule" in built && !blockers.length) return { ok: true, schedule: built.schedule };
  return { ok: false, message: blockers.join(" ") };
}
