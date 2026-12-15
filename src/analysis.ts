import { alignHistory, type LookbackYears } from "./alignment.ts";
import { defaultMarket } from "./market/default.ts";
import { reviewAllocation, type AllocationReview } from "./allocation-review.ts";
import { bundledEasyEquitiesTariff } from "./fees/bundled-easyequities-tariff.ts";
import {
  checkPricing,
  offersStandardSwitch,
  profileLabel,
  selectedProfile,
  type FeeProfileId,
  type FeeProfileSettings,
} from "./fees/fee-profile.ts";
import type { HistoryResult } from "./history.ts";
import { optimiseHrp } from "./hrp.ts";
import { StaleHistoryError } from "./stale-history-error.ts";
import { planTrades, type TradePlanInput } from "./trade-plan.ts";
import { buildTradeReview, unavailableTradeReview, type TradeReview } from "./trade-review.ts";

export type Holding = { ticker: string; value: number };
export type Portfolio = FeeProfileSettings & { holdings: Holding[]; cashToInvest: number };

export type AnalysisOptions = {
  lookbackYears: LookbackYears;
  refresh: boolean;
  allowStale: boolean;
};
/** Everything a run reads; the lifecycle copies the portfolio before the first await. */
export type AnalysisInput = { portfolio: Portfolio } & AnalysisOptions;

export type Analysis = {
  weights: Record<string, number>;
  /** Trade rows or the finished "unavailable" message; never both. */
  tradeReview: TradeReview;
  /** Absent when the weights were calculated but trades could not be planned. */
  review?: AllocationReview;
  profile: FeeProfileId;
  /** Finished fee-profile sentence for the results footer. */
  feeProfileLabel: string;
  lookbackYears: LookbackYears;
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

const failure = (
  message: string,
  flags: { offerStandardSwitch?: boolean; offerStaleRetry?: boolean } = {},
): AnalysisOutcome => ({
  kind: "failure",
  message,
  offerStandardSwitch: flags.offerStandardSwitch ?? false,
  offerStaleRetry: flags.offerStaleRetry ?? false,
});

function tryPlanTrades(input: TradePlanInput, portfolio: Portfolio) {
  try {
    const plan = planTrades(input);
    return { review: buildTradeReview(plan), plan };
  } catch (error) {
    const offerStandardSwitch = offersStandardSwitch(portfolio, error);
    return {
      review: unavailableTradeReview(
        error instanceof Error ? error.message : "Trades could not be planned.",
        offerStandardSwitch
          ? "Switch to Standard fees and enter your own rates. The target weights are not a trade recommendation."
          : "Review the fee assumptions and cash to invest, then analyse again. The target weights are not a trade recommendation.",
        offerStandardSwitch,
      ),
      plan: undefined,
    };
  }
}

export async function runAnalysis(
  { portfolio, lookbackYears, refresh, allowStale }: AnalysisInput,
  loadHistory: HistoryLoader,
  signal: AbortSignal,
): Promise<AnalysisOutcome> {
  if (!portfolio.holdings.length)
    return failure("Add at least one supported holding before analysing.");
  try {
    const pricing = checkPricing(
      portfolio,
      bundledEasyEquitiesTariff,
      portfolio.holdings.map((holding) => holding.ticker),
    );
    if (!pricing.ok)
      return failure(pricing.message, { offerStandardSwitch: pricing.offerStandardSwitch });
    const holdings = Object.fromEntries(
      portfolio.holdings.map(({ ticker, value }) => [ticker, value]),
    );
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
        feeSchedule: pricing.schedule,
      },
      portfolio,
    );
    return {
      kind: "success",
      analysis: {
        weights,
        tradeReview: planned.review,
        ...(planned.plan ? { review: reviewAllocation(holdings, weights, planned.plan) } : {}),
        profile: selectedProfile(portfolio),
        feeProfileLabel: profileLabel(selectedProfile(portfolio), bundledEasyEquitiesTariff),
        lookbackYears,
        startDate: aligned.startDate,
        endDate: aligned.endDate,
        stale: aligned.stale || fetched.some(({ result }) => result.stale),
        storageAvailable: fetched.every(({ result }) => result.storageAvailable),
      },
    };
  } catch (error) {
    return failure(error instanceof Error ? error.message : "Unable to analyse this portfolio.", {
      offerStandardSwitch: offersStandardSwitch(portfolio, error),
      offerStaleRetry: !allowStale && error instanceof StaleHistoryError,
    });
  }
}
