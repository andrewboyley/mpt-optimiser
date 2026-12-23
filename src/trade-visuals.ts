import { formatMoney, formatWeight, walletLabel } from "./format.ts";
import type { WalletTotals } from "./trade-plan.ts";
import type { TradeReviewRow } from "./trade-review.ts";

const MINUS = "\u2212";
const clampPct = (value: number) => Math.min(100, Math.max(0, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

export type WeightBar = {
  /** Positions as percentages of the track, which runs from 0 to the scale maximum. */
  tickPct: number;
  startPct: number;
  widthPct: number;
  targetPct: number;
  direction: "up" | "down" | "flat";
  currentText: string;
  afterText: string;
  targetText: string;
  deltaText: string;
  label: string;
};

type WeightPair = {
  currentWeight: number;
  projectedWeight: number;
  targetWeight: number;
};

/** Track scale: the largest now, after-trades or target weight among the rows. */
export const weightScale = (rows: WeightPair[]) =>
  Math.max(
    0,
    ...rows.flatMap((r) => [
      r.currentWeight,
      r.projectedWeight,
      r.targetWeight,
    ]),
  );

/** Now and after trades share one base, so the signed change has the sign of the trade. */
export function weightBar(row: WeightPair, scaleMax: number): WeightBar {
  const {
    currentWeight: current,
    projectedWeight: after,
    targetWeight: target,
  } = row;
  const at = (weight: number) =>
    scaleMax > 0 ? clampPct((weight / scaleMax) * 100) : 0;
  const points = (after - current) * 100;
  const direction =
    Math.abs(points) < 1e-9 ? "flat" : points > 0 ? "up" : "down";
  const sign = direction === "up" ? "+" : MINUS;
  const magnitude = Math.abs(points).toFixed(2);
  const tiny = direction !== "flat" && magnitude === "0.00";
  const size = tiny ? "<0.01" : magnitude;
  const deltaText = direction === "flat" ? "0.00 pt" : `${sign}${size} pt`;
  const change =
    direction === "flat"
      ? "no change"
      : `${direction === "up" ? "increase" : "decrease"} ${size} percentage points`;
  return {
    tickPct: at(current),
    startPct: at(Math.min(current, after)),
    widthPct: Math.abs(at(after) - at(current)),
    targetPct: at(target),
    direction,
    currentText: formatWeight(current),
    afterText: formatWeight(after),
    targetText: formatWeight(target),
    deltaText,
    label: `Weight ${formatWeight(current)} now, ${formatWeight(after)} after trades, target ${formatWeight(target)}, ${change}`,
  };
}

/** Signed display amount: a plus for buys, a true minus for sells. */
export const signedAmount = (side: TradeReviewRow["side"], formatted: string) =>
  `${side === "buy" ? "+" : MINUS}${formatted}`;

/** Size of a trade relative to the largest trade, as a percentage. */
export function amountShare(amount: number, largest: number) {
  return largest > 0 ? clampPct((amount / largest) * 100) : 0;
}

/** Largest gross trade per wallet; sizes only compare within one wallet's currency. */
export function largestByWallet(rows: TradeReviewRow[]) {
  const largest: Record<string, number> = {};
  for (const row of rows)
    largest[row.walletId] = Math.max(
      largest[row.walletId] ?? 0,
      row.grossAmount,
    );
  return largest;
}

/** Plain-text warning when a trade's fee is large against the trade itself. */
export function feeFlag(row: TradeReviewRow) {
  if (row.grossAmount <= 0) return undefined;
  if (row.estimatedFeeAmount > row.grossAmount) return "Fee over trade value";
  return undefined;
}

export type FundingSegment = {
  key: "cash" | "sales" | "left";
  label: string;
  amount: number;
  pct: number;
};

/** How one wallet's buys and their fees were paid, and what stays unspent. */
export function fundingSegments(
  rows: TradeReviewRow[],
  residualCash: number,
): FundingSegment[] {
  const buys = rows.filter((row) => row.side === "buy");
  const fromSales = buys.reduce((sum, row) => sum + row.fundedBySalesAmount, 0);
  const cost = buys.reduce(
    (sum, row) => sum + row.grossAmount + row.estimatedFeeAmount,
    0,
  );
  const amounts = [
    ["cash", "Cash to invest", round2(cost - fromSales)],
    ["sales", "Sales after sell fees", round2(fromSales)],
    ["left", "Cash left over", round2(residualCash)],
  ] as const;
  const total = amounts.reduce((sum, [, , amount]) => sum + amount, 0);
  return amounts.map(([key, label, amount]) => ({
    key,
    label,
    amount,
    pct: total > 0 ? (amount / total) * 100 : 0,
  }));
}

/** A funding bar only says something when more than one segment is non-zero. */
export const showFundingBar = (segments: FundingSegment[]) =>
  segments.filter((segment) => segment.amount > 0).length > 1;

/** Plain-text funding line, naming a single source in words. */
export function fundingText(segments: FundingSegment[]) {
  const used = segments.filter((segment) => segment.amount > 0);
  if (used.length === 1 && used[0].key === "sales")
    return "All from sales after sell fees";
  if (used.length === 1 && used[0].key === "cash")
    return "All from cash to invest";
  return "";
}

export type SummaryFigure = { label: string; amount: number; text: string };

/** The labelled figures of one wallet's summary, in its own currency; residual included. */
export function summaryFigures(wallet: WalletTotals): SummaryFigure[] {
  const figure = (label: string, amount: number): SummaryFigure => ({
    label,
    amount,
    text: formatMoney(amount, wallet.currency),
  });
  return [
    figure("Sales", wallet.salesAmount),
    figure("Sell fees", wallet.sellFeesAmount),
    figure("Purchases", wallet.purchasesAmount),
    figure("Buy fees", wallet.buyFeesAmount),
    figure("Cash left over", wallet.residualAmount),
  ];
}

export type WalletOverview = {
  id: string;
  label: string;
  trades: number;
  /** "3 trades", "No trades" or "No trades, 1 skipped". */
  status: string;
  /** One line of totals; absent when the wallet has no trades. */
  line?: string;
};

/** One entry per wallet section, in section order, for the jump strip and the section headers. */
export function walletOverview(review: {
  wallets: WalletTotals[];
  walletSections: { id: string; skippedCount: number }[];
  rows: { walletId: string }[];
}): WalletOverview[] {
  return review.walletSections.map((section) => {
    const wallet = review.wallets.find((w) => w.id === section.id)!;
    const trades = review.rows.filter((r) => r.walletId === section.id).length;
    const skipped = section.skippedCount
      ? `${section.skippedCount} skipped`
      : "";
    const status = trades
      ? [`${trades} ${trades === 1 ? "trade" : "trades"}`, skipped]
          .filter(Boolean)
          .join(", ")
      : ["No trades", skipped].filter(Boolean).join(", ");
    const money = (amount: number) => formatMoney(amount, wallet.currency);
    return {
      id: wallet.id,
      label: walletLabel(wallet.name, wallet.currency),
      trades,
      status,
      line: trades
        ? `Sell ${money(wallet.salesAmount)} · Buy ${money(wallet.purchasesAmount)} · Fees ${money(wallet.sellFeesAmount + wallet.buyFeesAmount)} · Left over ${money(wallet.residualAmount)}`
        : undefined,
    };
  });
}
