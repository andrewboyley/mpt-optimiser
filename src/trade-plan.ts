import { FeeUnavailableError, type FeeOrder, type FeeSchedule } from "./fees/fee-schedule.ts";
import { fromCents as amount, toCents as cents } from "./fees/money.ts";

export type TradePlanInput = {
  /** The one currency of the holdings, the cash and the fees. */
  currency: string;
  holdings: Record<string, number>;
  targetWeights: Record<string, number>;
  /** Planned investment budget before net proceeds from recommended sales. */
  cashToInvest: number;
  feeSchedule: FeeSchedule;
};

export type Trade = {
  ticker: string;
  side: "buy" | "sell";
  /** Gross value of the recommended trade, in the plan's currency. */
  grossAmount: number;
  estimatedFeeAmount: number;
  /** Buys are negative cash impact; sells are net proceeds. */
  cashImpactAmount: number;
  /** Part of a buy's cost (gross plus fee) paid from cash to invest; zero for sells. */
  fundedByCashAmount: number;
  /** Part of a buy's cost paid from net proceeds of planned sales; zero for sells. */
  fundedBySalesAmount: number;
};

/** A rebalancing order left out of the plan, with the reason. */
export type SkippedTrade = {
  ticker: string;
  side: "sell";
  grossAmount: number;
  estimatedFeeAmount: number;
  /** A sell that nets nothing (fee at or above its value) is not worth ordering. */
  reason: "fee-not-below-value";
};

export type TradePlan = {
  currency: string;
  trades: Trade[];
  skipped: SkippedTrade[];
  totalFeesAmount: number;
  cashToInvestAmount: number;
  residualCashAmount: number;
  /** Sum of sell gross values less their fees. */
  netSaleProceedsAmount: number;
  /** Total of the buys' `fundedBySalesAmount`. */
  fundedBySalesAmount: number;
  targetValuesAmount: Record<string, number>;
  /** Gross amounts, not guaranteed fills; review broker preview before ordering. */
  estimateOnly: true;
};

function validateMoney(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(`${label} must be a finite non-negative amount`);
}

function feeCents(schedule: FeeSchedule, currency: string, order: Omit<FeeOrder, "currency">) {
  const quote = schedule.quote({ ...order, currency });
  if (quote.status === "unavailable") throw new FeeUnavailableError([quote.reason]);
  return quote.feeCents;
}

/**
 * Rebalances current marked values toward HRP weights. Fees are charged only
 * on generated trades, never on the historical return series.
 */
export function planTrades(input: TradePlanInput): TradePlan {
  validateMoney(input.cashToInvest, "Cash to invest");

  const tickers = [
    ...new Set([...Object.keys(input.holdings), ...Object.keys(input.targetWeights)]),
  ].sort();
  let totalCents = cents(input.cashToInvest);
  for (const ticker of tickers) {
    const holding = input.holdings[ticker] ?? 0;
    validateMoney(holding, `Holding ${ticker}`);
    totalCents += cents(holding);
  }
  const weightTotal = Object.values(input.targetWeights).reduce((sum, weight) => sum + weight, 0);
  if (
    !tickers.length ||
    !Number.isFinite(weightTotal) ||
    weightTotal <= 0 ||
    Object.values(input.targetWeights).some((weight) => !Number.isFinite(weight) || weight < 0) ||
    Math.abs(weightTotal - 1) > 1e-8
  ) {
    throw new Error("Target weights must be finite, non-negative, and sum to one");
  }

  const targetValuesCents: Record<string, number> = Object.create(null);
  for (const ticker of tickers) {
    targetValuesCents[ticker] =
      ticker in input.targetWeights ? Math.round(totalCents * input.targetWeights[ticker]) : 0;
  }

  const trades: Trade[] = [];
  const skipped: SkippedTrade[] = [];
  const ownCashCents = cents(input.cashToInvest);
  let cashCents = ownCashCents;
  let netSalesCents = 0;
  let feesCents = 0;
  const sells: { ticker: string; gross: number; fee: number }[] = [];
  const needs: { ticker: string; amount: number }[] = [];

  for (const ticker of tickers) {
    const current = cents(input.holdings[ticker] ?? 0);
    const difference = targetValuesCents[ticker] - current;
    if (difference < 0) {
      const gross = Math.min(-difference, current);
      const fee = feeCents(input.feeSchedule, input.currency, {
        side: "sell",
        ticker,
        grossCents: gross,
      });
      if (fee >= gross) {
        skipped.push({
          ticker,
          side: "sell",
          grossAmount: amount(gross),
          estimatedFeeAmount: amount(fee),
          reason: "fee-not-below-value",
        });
        continue;
      }
      sells.push({ ticker, gross, fee });
      cashCents += gross - fee;
      netSalesCents += gross - fee;
    } else if (difference > 0) needs.push({ ticker, amount: difference });
  }

  for (const sell of sells) {
    feesCents += sell.fee;
    trades.push({
      ticker: sell.ticker,
      side: "sell",
      grossAmount: amount(sell.gross),
      estimatedFeeAmount: amount(sell.fee),
      cashImpactAmount: amount(sell.gross - sell.fee),
      fundedByCashAmount: 0,
      fundedBySalesAmount: 0,
    });
  }

  // Funding order: buys draw on cash to invest before any sale proceeds.
  let ownCashLeft = ownCashCents;
  let fundedBySalesCents = 0;

  for (const need of needs) {
    // Binary search prevents a fee-inclusive purchase from exceeding cash.
    let low = 0,
      high = Math.min(need.amount, cashCents);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (
        mid +
          feeCents(input.feeSchedule, input.currency, {
            side: "buy",
            ticker: need.ticker,
            grossCents: mid,
          }) <=
        cashCents
      )
        low = mid;
      else high = mid - 1;
    }
    const fee = feeCents(input.feeSchedule, input.currency, {
      side: "buy",
      ticker: need.ticker,
      grossCents: low,
    });
    if (low > 0) {
      const cost = low + fee;
      const fromCash = Math.min(cost, ownCashLeft);
      ownCashLeft -= fromCash;
      fundedBySalesCents += cost - fromCash;
      cashCents -= cost;
      feesCents += fee;
      trades.push({
        ticker: need.ticker,
        side: "buy",
        grossAmount: amount(low),
        estimatedFeeAmount: amount(fee),
        cashImpactAmount: -amount(cost),
        fundedByCashAmount: amount(fromCash),
        fundedBySalesAmount: amount(cost - fromCash),
      });
    }
  }

  return {
    trades,
    skipped,
    currency: input.currency,
    totalFeesAmount: amount(feesCents),
    cashToInvestAmount: amount(ownCashCents),
    residualCashAmount: amount(cashCents),
    netSaleProceedsAmount: amount(netSalesCents),
    fundedBySalesAmount: amount(fundedBySalesCents),
    targetValuesAmount: Object.fromEntries(
      tickers.map((ticker) => [ticker, amount(targetValuesCents[ticker])]),
    ),
    estimateOnly: true,
  };
}
