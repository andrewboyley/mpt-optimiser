import { alignHistory, type LookbackYears } from "./alignment.ts";
import { convertToHome } from "./home-currency.ts";
import { reviewAllocation, type AllocationReview } from "./allocation-review.ts";
import type { FeeSchedule } from "./fees/fee-schedule.ts";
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
  /** Defaults to the first wallet's currency. */
  homeCurrency?: string;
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
  homeCurrency: string;
  /** Symbols whose history is close, not adjusted close. */
  unadjusted: string[];
  periodsPerYear: number;
  storageAvailable: boolean;
};

export type AnalysisOutcome =
  | { kind: "success"; analysis: Analysis }
  | { kind: "failure"; message: string; offerStaleRetry: boolean };

export type HistoryLoader = (
  ticker: string,
  options: { refresh: boolean; allowStale: boolean; signal: AbortSignal },
) => Promise<HistoryResult>;

export type FxLoader = (
  base: string,
  quote: string,
  options: { refresh: boolean; allowStale: boolean; signal: AbortSignal },
) => Promise<HistoryResult>;

const PLANNER_ONE_CURRENCY = "Trades for several currencies need the next update";
const PLANNER_NEXT_STEP =
  "Use one currency for the holdings and wallet. The target weights are not a trade recommendation.";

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
  { portfolio, lookbackYears, refresh, allowStale, homeCurrency }: AnalysisInput,
  loadHistory: HistoryLoader,
  signal: AbortSignal,
  loadFx?: FxLoader,
): Promise<AnalysisOutcome> {
  if (!portfolio.holdings.length)
    return failure("Add at least one supported holding before analysing.");
  try {
    const schedules: Record<string, FeeSchedule> = {};
    for (const currency of new Set(
      [...portfolio.holdings, ...portfolio.wallets].map((x) => x.currency),
    )) {
      const pricing = checkPricing(
        portfolio.fees[currency],
        portfolio.holdings.filter((h) => h.currency === currency).map((holding) => holding.ticker),
        currency,
      );
      if (!pricing.ok) return failure(pricing.message);
      schedules[currency] = pricing.schedule;
    }
    const holdings = Object.fromEntries(
      portfolio.holdings.map(({ ticker, value }) => [ticker, value]),
    );
    const fetched = await Promise.all(
      portfolio.holdings.map(async ({ ticker }) => ({
        ticker,
        result: await loadHistory(ticker, { refresh, allowStale, signal }),
      })),
    );
    const home = homeCurrency ?? portfolio.wallets[0].currency;
    const foreign = [...new Set(fetched.map(({ result }) => result.series.currency))].filter(
      (currency) => currency !== home,
    );
    const rates = new Map(
      await Promise.all(
        foreign.map(async (currency) => {
          if (!loadFx) throw new Error(`No exchange rates are available for ${currency}/${home}.`);
          const { series } = await loadFx(currency, home, { refresh, allowStale, signal });
          return [currency, series] as const;
        }),
      ),
    );
    const converted = Object.fromEntries(
      fetched.map(({ ticker, result }) => {
        const rate = rates.get(result.series.currency);
        return [ticker, rate ? convertToHome(result.series, rate) : result.series];
      }),
    );
    const aligned = alignHistory(
      { ...converted, ...Object.fromEntries([...rates].map(([c, s]) => [`${c}${home}=X`, s])) },
      lookbackYears,
      { allowStale },
    );
    const homeValues = Object.fromEntries(
      fetched.map(({ ticker, result }) => {
        const rate = rates
          .get(result.series.currency)
          ?.observations.find((row) => row.date === aligned.endDate);
        return [ticker, holdings[ticker] * (rate?.close ?? 1)];
      }),
    );
    for (const [, key] of [...rates].map(([c]) => [c, `${c}${home}=X`]) as [string, string][]) {
      delete aligned.returns[key];
      delete aligned.prices[key];
    }
    const hrp = hrpDetails(aligned.returns);
    const weights = hrp.weights;
    // Interim until per-wallet-planner: the planner needs one currency.
    const [currency, ...others] = new Set(
      [...portfolio.holdings, ...portfolio.wallets].map((x) => x.currency),
    );
    const planned = others.length
      ? { review: unavailableTradeReview(PLANNER_ONE_CURRENCY, PLANNER_NEXT_STEP), plan: undefined }
      : tryPlanTrades({
          holdings,
          targetWeights: weights,
          currency,
          cashToInvest: portfolio.wallets[0].amount,
          feeSchedule: schedules[currency],
        });
    return {
      kind: "success",
      analysis: {
        weights,
        tradeReview: planned.review,
        ...(planned.plan ? { review: reviewAllocation(holdings, weights, planned.plan) } : {}),
        risk: buildRisk(aligned.returns, weights, homeValues, aligned.periodsPerYear),
        charts: buildChartData(aligned, weights, homeValues, hrp),
        lookbackYears,
        startDate: aligned.startDate,
        endDate: aligned.endDate,
        stale: aligned.stale || fetched.some(({ result }) => result.stale),
        homeCurrency: home,
        unadjusted: fetched
          .filter(({ result }) => result.series.unadjusted)
          .map(({ ticker }) => ticker),
        periodsPerYear: aligned.periodsPerYear,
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
