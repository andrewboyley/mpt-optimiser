import type { TradePlan } from "./trade-plan.ts";
import { fromCents, toCents as cents } from "./fees/money.ts";

export type TradeReviewRow = {
  id: string;
  ticker: string;
  side: "buy" | "sell";
  sideLabel: "Buy" | "Sell";
  grossZar: number;
  estimatedFeeZar: number;
  cashImpactZar: number;
  /** Part of a buy's cost (gross plus fee) paid from net proceeds of planned sales. */
  fundedBySalesZar: number;
};

export type TradeReview = {
  kind: "ready" | "none";
  rows: TradeReviewRow[];
  totalFeesZar: number;
  residualCashZar: number;
  cashToInvestZar: number;
  netSaleProceedsZar: number;
  dependsOnSales: boolean;
  /** Present only when a buy relies on planned sales. */
  settlementNote?: string;
};

export const formatZar = (amount: number) => amount.toFixed(2);

/**
 * Mirrors the planner's funding: sales are netted first, then buys draw on the
 * cash to invest before any sale proceeds.
 */
export function buildTradeReview(plan: TradePlan): TradeReview {
  let ownCash = cents(plan.cashToInvestZar);
  let netSales = 0;
  let fundedTotal = 0;
  const rows = plan.trades.map((trade): TradeReviewRow => {
    let funded = 0;
    if (trade.side === "sell") netSales += cents(trade.cashImpactZar);
    else {
      const cost = -cents(trade.cashImpactZar);
      const own = Math.min(cost, Math.max(ownCash, 0));
      ownCash -= own;
      funded = cost - own;
      fundedTotal += funded;
    }
    return {
      id: `${trade.side}-${trade.ticker}`,
      ticker: trade.ticker,
      side: trade.side,
      sideLabel: trade.side === "buy" ? "Buy" : "Sell",
      grossZar: trade.grossZar,
      estimatedFeeZar: trade.estimatedFeeZar,
      cashImpactZar: trade.cashImpactZar,
      fundedBySalesZar: fromCents(funded),
    };
  });
  const dependsOnSales = fundedTotal > 0;
  return {
    kind: rows.length ? "ready" : "none",
    rows,
    totalFeesZar: plan.totalFeesZar,
    residualCashZar: plan.residualCashZar,
    cashToInvestZar: plan.cashToInvestZar,
    netSaleProceedsZar: fromCents(netSales),
    dependsOnSales,
    settlementNote: dependsOnSales
      ? `Buys marked as relying on planned sales use ${formatZar(fromCents(fundedTotal))} ZAR of estimated net sale proceeds. Those proceeds may not be available until the sales settle, so confirm with your broker before placing those buys.`
      : undefined,
  };
}
