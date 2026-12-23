import { formatMoney } from "./format.ts";
import type { TradePlan, WalletTotals } from "./trade-plan.ts";

export type TradeReviewRow = {
  id: string;
  /** The wallet account the trade belongs to; rows are grouped by it. */
  walletId: string;
  walletName: string;
  /** Position in the order of placing this wallet's trades, from 1 in each wallet. */
  step: number;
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
  /** One line of help on why the trades are in this order. */
  orderNote: string;
  /** Present only when kind is "none". */
  noTradeMessage?: string;
  /** Present only when trades were left out because of their fee. */
  skippedNote?: string;
  /** Present only when a buy relies on planned sales. */
  settlementNote?: string;
  /** Present only when a currency's money cannot take its holdings to target. */
  limitedNote?: string;
  /** The same notes split by wallet id, to sit inside that wallet's section. */
  limitedNotes: Record<string, string>;
  /** Wallet id to a gentle hint, for a wallet that starts with no cash. */
  cashNotes: Record<string, string>;
};

export type UnavailableTradeReview = {
  kind: "unavailable";
  /** Finished reason and next step, ready to show. */
  message: string;
};

export type TradeReview = PlannedTradeReview | UnavailableTradeReview;

const orderNote =
  "Place each wallet's trades in this order. If you stop part-way, your portfolio stays as balanced as it can be.";
export const noCashNote =
  "No cash to invest in this wallet, so it can only rebalance by selling to buy.";
const noTradeMessage = "No trades needed. Your portfolio already matches the target.";

/** Presents a plan; the funding attribution is the plan's, not re-derived here. */
export function buildTradeReview(plan: TradePlan): PlannedTradeReview {
  const names = new Map(plan.walletTotals.map((w) => [w.id, w.name]));
  const rows = plan.trades.map((trade): TradeReviewRow => ({
    id: `${trade.walletId}-${trade.side}-${trade.ticker}`,
    walletId: trade.walletId,
    walletName: names.get(trade.walletId)!,
    step: trade.step,
    ticker: trade.ticker,
    currency: trade.currency,
    side: trade.side,
    sideLabel: trade.side === "buy" ? "Buy" : "Sell",
    grossAmount: trade.grossAmount,
    estimatedFeeAmount: trade.estimatedFeeAmount,
    cashImpactAmount: trade.cashImpactAmount,
    fundedBySalesAmount: trade.fundedBySalesAmount,
  }));
  const fromSales = new Map<string, number>();
  for (const row of rows)
    if (row.fundedBySalesAmount > 0)
      fromSales.set(row.currency, (fromSales.get(row.currency) ?? 0) + row.fundedBySalesAmount);
  const dependsOnSales = fromSales.size > 0;
  const list = (parts: string[]) => parts.join(", ").replace(/, ([^,]*)$/, " and $1");
  const limitedNotes: Record<string, string> = Object.fromEntries(
    plan.limited.map((l) => {
      const wallet = plan.walletTotals.find((w) => w.id === l.walletId)!;
      const where = wallet.salesAmount > 0 ? "wallet and sales" : "wallet";
      return [
        l.walletId,
        `${wallet.name} buys are limited to the ${formatMoney(l.availableAmount, l.currency)} in your ${wallet.name} ${where}.`,
      ];
    }),
  );
  for (const walletId of new Set(plan.aboveTarget.map((a) => a.walletId))) {
    const name = names.get(walletId)!;
    const above = plan.aboveTarget.filter((a) => a.walletId === walletId).map((a) => a.ticker);
    const tickers = list(above);
    limitedNotes[walletId] = [
      limitedNotes[walletId],
      `${name} wallet: ${tickers} ${above.length === 1 ? "stays" : "stay"} above target because its sale money could only sit as cash in this wallet.`,
    ]
      .filter(Boolean)
      .join(" ");
  }
  const limitedNote = Object.keys(limitedNotes).length
    ? Object.values(limitedNotes).join(" ")
    : undefined;
  const feeSkips = plan.skipped.filter((s) => s.reason === "fee-over-1-percent");
  const valueSkips = plan.skipped.filter((s) => s.reason === "fee-not-below-value");
  const skippedNote = plan.skipped.length
    ? [
        valueSkips.length &&
          `Not planned because the estimated fee is not below the sale value: ${valueSkips.map((s) => s.ticker).join(", ")}.`,
        feeSkips.length &&
          `Not planned because the estimated fee is over 1% of the trade: ${feeSkips.map((s) => s.ticker).join(", ")}.`,
      ]
        .filter(Boolean)
        .join(" ")
    : undefined;
  const cashNotes = Object.fromEntries(
    plan.walletTotals.filter((w) => w.startAmount === 0).map((w) => [w.id, noCashNote]),
  );
  return {
    kind: rows.length ? "ready" : "none",
    rows,
    wallets: plan.walletTotals,
    homeCurrency: plan.homeCurrency,
    title:
      plan.walletTotals.length === 1
        ? `Proposed trades (${plan.walletTotals[0].currency})`
        : "Proposed trades",
    totalFeesAmount: plan.totalFeesAmount,
    residualCashAmount: plan.residualCashAmount,
    cashToInvestAmount: plan.cashToInvestAmount,
    netSaleProceedsAmount: plan.netSaleProceedsAmount,
    dependsOnSales,
    orderNote,
    skippedNote,
    noTradeMessage: rows.length ? undefined : noTradeMessage,
    settlementNote: dependsOnSales
      ? `Buys use ${list([...fromSales].map(([currency, amount]) => formatMoney(amount, currency)))} from sales; sales may not settle first.`
      : undefined,
    limitedNote,
    limitedNotes,
    cashNotes,
  };
}

export function unavailableTradeReview(reason: string, nextStep: string): UnavailableTradeReview {
  return {
    kind: "unavailable",
    message: `${reason.replace(/\.?$/, ".")} Next step: ${nextStep}`,
  };
}
