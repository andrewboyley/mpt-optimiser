import { defaultMarket } from "./market/default.ts";
import type { TradePlan } from "./trade-plan.ts";

export type TradeReviewRow = {
  id: string;
  ticker: string;
  side: "buy" | "sell";
  sideLabel: "Buy" | "Sell";
  grossAmount: number;
  estimatedFeeAmount: number;
  cashImpactAmount: number;
  /** Part of a buy's cost (gross plus fee) paid from net proceeds of planned sales. */
  fundedBySalesAmount: number;
};

export type PlannedTradeReview = {
  kind: "ready" | "none";
  rows: TradeReviewRow[];
  totalFeesAmount: number;
  residualCashAmount: number;
  cashToInvestAmount: number;
  netSaleProceedsAmount: number;
  dependsOnSales: boolean;
  /** Present only when kind is "none". */
  noTradeMessage?: string;
  /** Present only when sells were left out because their fee is not below their value. */
  skippedNote?: string;
  /** Present only when a buy relies on planned sales. */
  settlementNote?: string;
};

export type UnavailableTradeReview = {
  kind: "unavailable";
  /** Finished reason and next step, ready to show. */
  message: string;
  offerStandardSwitch: boolean;
};

export type TradeReview = PlannedTradeReview | UnavailableTradeReview;

export const formatAmount = (amount: number) => amount.toFixed(2);

const noTradeMessage =
  "No trades needed. A trade is planned only when a holding's value differs from its target value (target weight × holdings plus cash to invest, to the cent). No holding is above its target, and cash to invest cannot buy any shortfall once the estimated fee is included.";

/** Presents a plan; the funding attribution is the plan's, not re-derived here. */
export function buildTradeReview(plan: TradePlan): PlannedTradeReview {
  const rows = plan.trades.map((trade): TradeReviewRow => ({
    id: `${trade.side}-${trade.ticker}`,
    ticker: trade.ticker,
    side: trade.side,
    sideLabel: trade.side === "buy" ? "Buy" : "Sell",
    grossAmount: trade.grossAmount,
    estimatedFeeAmount: trade.estimatedFeeAmount,
    cashImpactAmount: trade.cashImpactAmount,
    fundedBySalesAmount: trade.fundedBySalesAmount,
  }));
  const dependsOnSales = plan.fundedBySalesAmount > 0;
  const skippedNote = plan.skipped.length
    ? `Not planned because the estimated fee is not below the sale value: ${plan.skipped.map((s) => s.ticker).join(", ")}.`
    : undefined;
  return {
    kind: rows.length ? "ready" : "none",
    rows,
    totalFeesAmount: plan.totalFeesAmount,
    residualCashAmount: plan.residualCashAmount,
    cashToInvestAmount: plan.cashToInvestAmount,
    netSaleProceedsAmount: plan.netSaleProceedsAmount,
    dependsOnSales,
    skippedNote,
    noTradeMessage: rows.length ? undefined : noTradeMessage,
    settlementNote: dependsOnSales
      ? `Buys marked as relying on planned sales use ${formatAmount(plan.fundedBySalesAmount)} ${defaultMarket.currency} of estimated net sale proceeds. Those proceeds may not be available until the sales settle, so confirm with your broker before placing those buys.`
      : undefined,
  };
}

export function unavailableTradeReview(
  reason: string,
  nextStep: string,
  offerStandardSwitch: boolean,
): UnavailableTradeReview {
  return {
    kind: "unavailable",
    message: `${reason.replace(/\.?$/, ".")} Next step: ${nextStep}`,
    offerStandardSwitch,
  };
}
