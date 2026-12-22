import type { TradePlan } from "./trade-plan.ts";

export type AllocationRow = {
  ticker: string;
  /** Share of holdings plus cash to invest, the same base as projectedWeight. */
  currentWeight: number;
  targetWeight: number;
  /** Share of post-trade holdings plus residual cash. */
  projectedWeight: number;
  /** Target minus projected; positive means still underweight. */
  gap: number;
};

export type AllocationReview = {
  rows: AllocationRow[];
  /** Cash to invest as a share of holdings plus cash to invest. */
  currentCashWeight: number;
  /** Residual cash as a share of the projected total. */
  projectedCashWeight: number;
};

/** Pure comparison of current, target and projected weights for a trade plan. */
export function reviewAllocation(
  /** Marked values in the plan's home currency. */
  holdings: Record<string, number>,
  targetWeights: Record<string, number>,
  plan: TradePlan,
  /** Home value of one unit of each trade currency; the home currency is 1. */
  fxRates: Record<string, number> = {},
): AllocationReview {
  const tickers = [...new Set([...Object.keys(holdings), ...Object.keys(targetWeights)])].sort();
  const projected: Record<string, number> = {};
  for (const ticker of tickers) projected[ticker] = holdings[ticker] ?? 0;
  for (const trade of plan.trades) {
    const gross = trade.grossAmount * (fxRates[trade.currency] ?? 1);
    projected[trade.ticker] += trade.side === "buy" ? gross : -gross;
  }
  const share = (amount: number, total: number) => (total > 0 ? amount / total : 0);
  const currentTotal =
    tickers.reduce((sum, ticker) => sum + (holdings[ticker] ?? 0), 0) + plan.cashToInvestAmount;
  const projectedTotal =
    tickers.reduce((sum, ticker) => sum + projected[ticker], 0) + plan.residualCashAmount;
  return {
    currentCashWeight: share(plan.cashToInvestAmount, currentTotal),
    rows: tickers.map((ticker) => {
      const targetWeight = targetWeights[ticker] ?? 0;
      const projectedWeight = share(projected[ticker], projectedTotal);
      return {
        ticker,
        currentWeight: share(holdings[ticker] ?? 0, currentTotal),
        targetWeight,
        projectedWeight,
        gap: targetWeight - projectedWeight,
      };
    }),
    projectedCashWeight: share(plan.residualCashAmount, projectedTotal),
  };
}

export type WeightMove = {
  ticker: string;
  /** Null when no trade plan gives a current weight. */
  currentWeight: number | null;
  targetWeight: number;
  /** Signed move now to target in points, as text. */
  moveText: string;
  label: string;
};

const pct1 = (weight: number) => `${(weight * 100).toFixed(1)}%`;

/** Each holding's move from its current to its target weight, largest target first. */
export function weightMoves(review: AllocationReview): WeightMove[] {
  return [...review.rows]
    .sort((a, b) => b.targetWeight - a.targetWeight || a.ticker.localeCompare(b.ticker))
    .map(({ ticker, currentWeight, targetWeight }) => {
      const points = (targetWeight - currentWeight) * 100;
      const size = Math.abs(points).toFixed(1);
      const flat = size === "0.0";
      const change = flat ? "no change" : `${points > 0 ? "increase" : "decrease"} ${size} points`;
      return {
        ticker,
        currentWeight,
        targetWeight,
        moveText: flat ? "0.0 pt" : `${points > 0 ? "+" : "\u2212"}${size} pt`,
        label: `${ticker}: now ${pct1(currentWeight)}, target ${pct1(targetWeight)}, ${change}`,
      };
    });
}

/** Target-only rows for when no trade plan exists, so there is no current weight to compare. */
export function targetMoves(targetWeights: Record<string, number>): WeightMove[] {
  return Object.entries(targetWeights)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([ticker, targetWeight]) => ({
      ticker,
      currentWeight: null,
      targetWeight,
      moveText: "",
      label: `${ticker}: target ${pct1(targetWeight)}`,
    }));
}
