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
  /** Defaults to the portfolio's home currency. */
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
  const allHoldings = portfolio.wallets.flatMap((w) =>
    w.holdings.map((h) => ({ ...h, walletId: w.id })),
  );
  if (!allHoldings.length) return failure("Add at least one supported holding before analysing.");
  try {
    const schedules: Record<string, FeeSchedule> = {};
    for (const wallet of portfolio.wallets) {
      const pricing = checkPricing(
        wallet.fees,
        wallet.holdings.map((holding) => holding.ticker),
        wallet.currency,
      );
      if (!pricing.ok) return failure(pricing.message);
      schedules[wallet.id] = pricing.schedule;
    }
    // One asset per symbol: the same symbol in two wallets counts once, at the sum of its values.
    const holdings: Record<string, number> = {};
    for (const { ticker, value } of allHoldings) holdings[ticker] = (holdings[ticker] ?? 0) + value;
    const fetched = await Promise.all(
      Object.keys(holdings).map(async (ticker) => ({
        ticker,
        result: await loadHistory(ticker, { refresh, allowStale, signal }),
      })),
    );
    const home = homeCurrency ?? portfolio.homeCurrency;
    const foreign = [
      ...new Set([
        ...fetched.map(({ result }) => result.series.currency),
        ...portfolio.wallets.map((wallet) => wallet.currency),
      ]),
    ].filter((currency) => currency !== home);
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
    const fxRates: Record<string, number> = { [home]: 1 };
    for (const [currency, series] of rates)
      fxRates[currency] = series.observations.find((row) => row.date === aligned.endDate)!.close;
    const planned = tryPlanTrades({
      holdings: allHoldings.map(({ ticker, value, currency, walletId }) => ({
        ticker,
        value,
        currency,
        walletId,
      })),
      targetWeights: weights,
      wallets: portfolio.wallets.map(({ id, name, currency, amount }) => ({
        id,
        name,
        currency,
        amount,
      })),
      feeSchedules: schedules,
      fxRates,
      homeCurrency: home,
    });
    return {
      kind: "success",
      analysis: {
        weights,
        tradeReview: planned.review,
        ...(planned.plan
          ? { review: reviewAllocation(homeValues, weights, planned.plan, fxRates) }
          : {}),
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
