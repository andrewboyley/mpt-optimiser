import { alignHistory, type LookbackYears } from "./alignment.ts";
import { defaultMarket } from "./market/default.ts";
import { reviewAllocation, type AllocationReview } from "./allocation-review.ts";
import { checkPricing, type FeeProfileSettings } from "./fees/fee-profile.ts";
import type { HistoryResult } from "./history.ts";
import { buildChartData, type ChartData } from "./charts-data.ts";
import { hrpDetails } from "./hrp.ts";
import { buildRisk, type Risk } from "./risk.ts";
import { StaleHistoryError } from "./stale-history-error.ts";
import { planTrades, type TradePlanInput } from "./trade-plan.ts";
import { buildTradeReview, unavailableTradeReview, type TradeReview } from "./trade-review.ts";

export type Holding = { ticker: string; value: number };
export type Portfolio = FeeProfileSettings & {
  holdings: Holding[];
  cashToInvest: number;
};

export type AnalysisOptions = {
  lookbackYears: LookbackYears;
  refresh: boolean;
  allowStale: boolean;
  allowConversion?: boolean;
  conversionFeePercent?: number;
};
/** Everything a run reads; the lifecycle copies the portfolio before the first await. */
export type AnalysisInput = { portfolio: Portfolio } & AnalysisOptions;

export type Analysis = {
  weights: Record<string, number>;
  /** Trade rows or the finished "unavailable" message; never both. */
  tradeReview: TradeReview;
  /** Absent when the weights were calculated but trades could not be planned. */
  review?: AllocationReview;
  /** Derived from the aligned daily returns; present whether or not trades were planned. */
  risk: Risk;
  /** Compact series derived from the same aligned history, for the Charts section. */
  charts: ChartData;
  lookbackYears: LookbackYears;
  startDate: string;
  endDate: string;
  stale: boolean;
  storageAvailable: boolean;
};

export type AnalysisOutcome =
  | { kind: "success"; analysis: Analysis }
  | { kind: "failure"; message: string; offerStaleRetry: boolean };

export type HistoryLoader = (
  ticker: string,
  options: { refresh: boolean; allowStale: boolean; signal: AbortSignal },
) => Promise<HistoryResult>;

const failure = (message: string, offerStaleRetry = false): AnalysisOutcome => ({
  kind: "failure",
  message,
  offerStaleRetry,
});

function tryPlanTrades(input: TradePlanInput) {
  try {
    const plan = planTrades(input);
    return { review: buildTradeReview(plan), plan };
  } catch (error) {
    return {
      review: unavailableTradeReview(
        error instanceof Error ? error.message : "Trades could not be planned.",
        "Review the fee assumptions and cash to invest, then analyse again. The target weights are not a trade recommendation.",
      ),
      plan: undefined,
    };
  }
}

export async function runAnalysis(
  {
    portfolio,
    lookbackYears,
    refresh,
    allowStale,
    allowConversion = false,
    conversionFeePercent = 0,
  }: AnalysisInput,
  loadHistory: HistoryLoader,
  signal: AbortSignal,
): Promise<AnalysisOutcome> {
  if (!portfolio.holdings.length)
    return failure("Add at least one supported holding before analysing.");
  try {
    const pricing = checkPricing(
      portfolio,
      portfolio.holdings.map((holding) => holding.ticker),
    );
    if (!pricing.ok) return failure(pricing.message);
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
    const hrp = hrpDetails(aligned.returns);
    const weights = hrp.weights;
    const planned = tryPlanTrades({
      holdings: portfolio.holdings.map(({ ticker, value }) => ({
        ticker,
        value,
        currency: defaultMarket.currency,
      })),
      targetWeights: weights,
      wallets: [{ currency: defaultMarket.currency, amount: portfolio.cashToInvest }],
      feeSchedules: { [defaultMarket.currency]: pricing.schedule },
      fxRates: {},
      homeCurrency: defaultMarket.currency,
      allowConversion,
      conversionFeePercent,
    });
    return {
      kind: "success",
      analysis: {
        weights,
        tradeReview: planned.review,
        ...(planned.plan ? { review: reviewAllocation(holdings, weights, planned.plan) } : {}),
        risk: buildRisk(aligned.returns, weights, holdings),
        charts: buildChartData(aligned, weights, holdings, hrp),
        lookbackYears,
        startDate: aligned.startDate,
        endDate: aligned.endDate,
        stale: aligned.stale || fetched.some(({ result }) => result.stale),
        storageAvailable: fetched.every(({ result }) => result.storageAvailable),
      },
    };
  } catch (error) {
    return failure(
      error instanceof Error ? error.message : "Unable to analyse this portfolio.",
      !allowStale && error instanceof StaleHistoryError,
    );
  }
}
