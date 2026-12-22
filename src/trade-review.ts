import { formatMoney } from "./format.ts";
import type { Conversion, TradePlan, WalletTotals } from "./trade-plan.ts";

export type TradeReviewRow = {
  id: string;
  ticker: string;
  currency: string;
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
  /** Conversions come before the buys; empty unless conversion was allowed and needed. */
  conversions: Conversion[];
  /** One group of totals per wallet, each in its own currency. */
  wallets: WalletTotals[];
  homeCurrency: string;
  /** Heading text; names the currency only when the plan has one. */
  title: string;
  /** Plan-wide figures are in the home currency. */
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
};

export type TradeReview = PlannedTradeReview | UnavailableTradeReview;

const noTradeMessage = "No trades needed. Your portfolio already matches the target.";

/** Presents a plan; the funding attribution is the plan's, not re-derived here. */
export function buildTradeReview(plan: TradePlan): PlannedTradeReview {
  const rows = plan.trades.map((trade): TradeReviewRow => ({
    id: `${trade.side}-${trade.ticker}`,
    ticker: trade.ticker,
    currency: trade.currency,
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
    kind: rows.length || plan.conversions.length ? "ready" : "none",
    rows,
    conversions: plan.conversions,
    wallets: plan.walletTotals,
    homeCurrency: plan.homeCurrency,
    title:
      plan.walletTotals.length === 1 ? `Proposed trades (${plan.homeCurrency})` : "Proposed trades",
    totalFeesAmount: plan.totalFeesAmount,
    residualCashAmount: plan.residualCashAmount,
    cashToInvestAmount: plan.cashToInvestAmount,
    netSaleProceedsAmount: plan.netSaleProceedsAmount,
    dependsOnSales,
    skippedNote,
    noTradeMessage: rows.length ? undefined : noTradeMessage,
    settlementNote: dependsOnSales
      ? `Buys use ${formatMoney(plan.fundedBySalesAmount, plan.homeCurrency)} from sales; sales may not settle first.`
      : undefined,
  };
}

export function unavailableTradeReview(reason: string, nextStep: string): UnavailableTradeReview {
  return {
    kind: "unavailable",
    message: `${reason.replace(/\.?$/, ".")} Next step: ${nextStep}`,
  };
}
