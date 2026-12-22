import { formatMoney } from "./format.ts";
import { fromCents, toCents } from "./fees/money.ts";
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
  currency: string;
  kind: "ready" | "none";
  rows: TradeReviewRow[];
  totalFeesAmount: number;
  totalBuyFeesAmount: number;
  totalSellFeesAmount: number;
  /** Gross value of all sells and of all buys. */
  totalSalesAmount: number;
  totalPurchasesAmount: number;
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
};

export type TradeReview = PlannedTradeReview | UnavailableTradeReview;

const noTradeMessage = "No trades needed. Your portfolio already matches the target.";

const feeTotal = (rows: TradeReviewRow[], side: TradeReviewRow["side"]) =>
  fromCents(
    rows
      .filter((row) => row.side === side)
      .reduce((sum, row) => sum + toCents(row.estimatedFeeAmount), 0),
  );

const grossTotal = (rows: TradeReviewRow[], side: TradeReviewRow["side"]) =>
  fromCents(
    rows.filter((row) => row.side === side).reduce((sum, row) => sum + toCents(row.grossAmount), 0),
  );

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
    currency: plan.currency,
    rows,
    totalFeesAmount: plan.totalFeesAmount,
    totalBuyFeesAmount: feeTotal(rows, "buy"),
    totalSellFeesAmount: feeTotal(rows, "sell"),
    totalSalesAmount: grossTotal(rows, "sell"),
    totalPurchasesAmount: grossTotal(rows, "buy"),
    residualCashAmount: plan.residualCashAmount,
    cashToInvestAmount: plan.cashToInvestAmount,
    netSaleProceedsAmount: plan.netSaleProceedsAmount,
    dependsOnSales,
    skippedNote,
    noTradeMessage: rows.length ? undefined : noTradeMessage,
    settlementNote: dependsOnSales
      ? `Buys use ${formatMoney(plan.fundedBySalesAmount, plan.currency)} from sales; sales may not settle first.`
      : undefined,
  };
}

export function unavailableTradeReview(reason: string, nextStep: string): UnavailableTradeReview {
  return {
    kind: "unavailable",
    message: `${reason.replace(/\.?$/, ".")} Next step: ${nextStep}`,
  };
}
