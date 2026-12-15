import { alignHistory, type LookbackYears } from "./alignment.ts";
import { defaultMarket } from "./market/default.ts";
import { reviewAllocation, type AllocationReview } from "./allocation-review.ts";
import { bundledEasyEquitiesTariff } from "./fees/bundled-easyequities-tariff.ts";
import { FeeUnavailableError } from "./fees/fee-schedule.ts";
import {
  chooseFeeSchedule,
  pricingBlockers,
  selectedProfile,
  type FeeProfileId,
  type FeeProfileSettings,
} from "./fees/fee-profile.ts";
import type { HistoryResult } from "./history.ts";
import { optimiseHrp } from "./hrp.ts";
import { StaleHistoryError } from "./stale-history-error.ts";
import { planTrades, type TradePlan, type TradePlanInput } from "./trade-plan.ts";

export type Holding = { ticker: string; value: number };
export type Portfolio = FeeProfileSettings & { holdings: Holding[]; cashToInvest: number };

export type AnalysisOptions = {
  lookbackYears: LookbackYears;
  refresh: boolean;
  allowStale: boolean;
};
/** Everything a run reads, copied before the first await. */
export type AnalysisInput = { portfolio: Portfolio } & AnalysisOptions;

export type Analysis = {
  weights: Record<string, number>;
  /** Absent when the weights were calculated but trades could not be planned. */
  plan?: TradePlan;
  review?: AllocationReview;
  planUnavailable?: { reason: string; nextStep: string; offerStandardSwitch?: boolean };
  profile: FeeProfileId;
  startDate: string;
  endDate: string;
  stale: boolean;
  storageAvailable: boolean;
};

export type AnalysisOutcome =
  | { kind: "success"; analysis: Analysis }
  | { kind: "failure"; message: string; offerStandardSwitch: boolean; offerStaleRetry: boolean };

export type HistoryLoader = (
  ticker: string,
  options: { refresh: boolean; allowStale: boolean; signal: AbortSignal },
) => Promise<HistoryResult>;

export const snapshotAnalysisInput = (
  portfolio: Portfolio,
  options: AnalysisOptions,
): AnalysisInput => ({ portfolio: structuredClone(portfolio), ...options });

const failure = (
  message: string,
  flags: { offerStandardSwitch?: boolean; offerStaleRetry?: boolean } = {},
): AnalysisOutcome => ({
  kind: "failure",
  message,
  offerStandardSwitch: flags.offerStandardSwitch ?? false,
  offerStaleRetry: flags.offerStaleRetry ?? false,
});

function tryPlanTrades(input: TradePlanInput, easyEquities: boolean) {
  try {
    return { plan: planTrades(input), unavailable: undefined };
  } catch (error) {
    const offerStandardSwitch = error instanceof FeeUnavailableError && easyEquities;
    const unavailable = {
      reason: error instanceof Error ? error.message : "Trades could not be planned.",
      nextStep: offerStandardSwitch
        ? "Switch to Standard fees and enter your own rates. The target weights are not a trade recommendation."
        : "Review the fee assumptions and cash to invest, then analyse again. The target weights are not a trade recommendation.",
      offerStandardSwitch,
    };
    return { plan: undefined, unavailable };
  }
}

export async function runAnalysis(
  { portfolio, lookbackYears, refresh, allowStale }: AnalysisInput,
  loadHistory: HistoryLoader,
  signal: AbortSignal,
): Promise<AnalysisOutcome> {
  if (!portfolio.holdings.length)
    return failure("Add at least one supported holding before analysing.");
  const easyEquities = selectedProfile(portfolio) === "easyequities";
  const choice = chooseFeeSchedule(portfolio, bundledEasyEquitiesTariff);
  const blockers = choice.ok
    ? pricingBlockers(
        choice.schedule,
        portfolio.holdings.map((holding) => holding.ticker),
      )
    : [choice.reason];
  if (!choice.ok || blockers.length)
    return easyEquities
      ? failure(`Trades cannot be priced with the EasyEquities estimate: ${blockers.join(" ")}`, {
          offerStandardSwitch: true,
        })
      : failure(blockers.join(" "));
  const holdings = Object.fromEntries(
    portfolio.holdings.map(({ ticker, value }) => [ticker, value]),
  );
  try {
    const fetched = await Promise.all(
      portfolio.holdings.map(async ({ ticker }) => ({
        ticker,
        result: await loadHistory(ticker, { refresh, allowStale, signal }),
      })),
    );
    const aligned = alignHistory(
      Object.fromEntries(fetched.map(({ ticker, result }) => [ticker, result.series])),
      lookbackYears,
      { market: defaultMarket, allowStale },
    );
    const weights = optimiseHrp(aligned.returns);
    const planned = tryPlanTrades(
      {
        holdings,
        targetWeights: weights,
        cashToInvest: portfolio.cashToInvest,
        feeSchedule: choice.schedule,
      },
      easyEquities,
    );
    return {
      kind: "success",
      analysis: {
        weights,
        ...(planned.plan
          ? { plan: planned.plan, review: reviewAllocation(holdings, weights, planned.plan) }
          : { planUnavailable: planned.unavailable }),
        profile: selectedProfile(portfolio),
        startDate: aligned.startDate,
        endDate: aligned.endDate,
        stale: aligned.stale || fetched.some(({ result }) => result.stale),
        storageAvailable: fetched.every(({ result }) => result.storageAvailable),
      },
    };
  } catch (error) {
    return failure(error instanceof Error ? error.message : "Unable to analyse this portfolio.", {
      offerStandardSwitch: error instanceof FeeUnavailableError && easyEquities,
      offerStaleRetry: !allowStale && error instanceof StaleHistoryError,
    });
  }
}
