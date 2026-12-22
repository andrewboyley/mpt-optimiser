import { alignHistory, type LookbackYears } from "./alignment.ts";
import { interimCalendar } from "./market/interim-calendar.ts";
import { reviewAllocation, type AllocationReview } from "./allocation-review.ts";
import { checkPricing } from "./fees/fee-profile.ts";
import type { HistoryResult } from "./history.ts";
import { buildChartData, type ChartData } from "./charts-data.ts";
import type { Portfolio } from "./portfolio/types.ts";
import { hrpDetails } from "./hrp.ts";
import { buildRisk, type Risk } from "./risk.ts";
import { StaleHistoryError } from "./stale-history-error.ts";
import { planTrades, type TradePlanInput } from "./trade-plan.ts";
import { buildTradeReview, unavailableTradeReview, type TradeReview } from "./trade-review.ts";

export type { Holding, Portfolio, Wallet } from "./portfolio/types.ts";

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
  /** Derived from the aligned daily returns; present whether or not trades were planned. */
  risk: Risk;
  /** Compact series derived from the same aligned history, for the Charts section. */
  charts: ChartData;
  /** The one currency of the holdings, wallet and trades. */
  currency: string;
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

/** Interim: lifted when analysis converts every series into one home currency. */
export const MIXED_CURRENCIES = "Mixed currencies need the next update";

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
        "Review the fee assumptions and the wallet, then analyse again. The target weights are not a trade recommendation.",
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
  const currencies = new Set([...portfolio.holdings, ...portfolio.wallets].map((x) => x.currency));
  if (currencies.size !== 1) return failure(MIXED_CURRENCIES);
  const [currency] = currencies;
  try {
    const pricing = checkPricing(
      portfolio.fees[currency],
      portfolio.holdings.map((holding) => holding.ticker),
      currency,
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
      { calendar: interimCalendar, allowStale },
    );
    const hrp = hrpDetails(aligned.returns);
    const weights = hrp.weights;
    const planned = tryPlanTrades({
      holdings,
      targetWeights: weights,
      currency,
      cashToInvest: portfolio.wallets[0].amount,
      feeSchedule: pricing.schedule,
    });
    return {
      kind: "success",
      analysis: {
        weights,
        tradeReview: planned.review,
        ...(planned.plan ? { review: reviewAllocation(holdings, weights, planned.plan) } : {}),
        risk: buildRisk(aligned.returns, weights, holdings),
        charts: buildChartData(aligned, weights, holdings, hrp),
        currency,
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
