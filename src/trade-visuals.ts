import type { TradeReviewRow } from "./trade-review.ts";

const MINUS = "\u2212";
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const clampPct = (value: number) => Math.min(100, Math.max(0, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

export type WeightBar = {
  /** Positions as percentages of the track, which runs from 0 to the scale maximum. */
  tickPct: number;
  startPct: number;
  widthPct: number;
  direction: "up" | "down" | "flat";
  currentText: string;
  targetText: string;
  deltaText: string;
  label: string;
};

/** Track scale: the largest current or target weight among the given pairs. */
export const weightScale = (pairs: { currentWeight: number; targetWeight: number }[]) =>
  Math.max(0, ...pairs.flatMap((pair) => [pair.currentWeight, pair.targetWeight]));

export function weightBar(current: number, target: number, scaleMax: number): WeightBar {
  const at = (weight: number) => (scaleMax > 0 ? clampPct((weight / scaleMax) * 100) : 0);
  const deltaPoints = Number(((target - current) * 100).toFixed(1));
  const direction = deltaPoints > 0 ? "up" : deltaPoints < 0 ? "down" : "flat";
  const magnitude = Math.abs(deltaPoints).toFixed(1);
  const deltaText =
    direction === "flat" ? "0.0 pt" : `${direction === "up" ? "+" : MINUS}${magnitude} pt`;
  const change =
    direction === "flat"
      ? "no change"
      : `${direction === "up" ? "increase" : "decrease"} ${magnitude} points`;
  return {
    tickPct: at(current),
    startPct: at(Math.min(current, target)),
    widthPct: Math.abs(at(target) - at(current)),
    direction,
    currentText: pct(current),
    targetText: pct(target),
    deltaText,
    label: `Weight ${pct(current)} now, ${pct(target)} target, ${change}`,
  };
}

/** Signed display amount: a plus for buys, a true minus for sells. */
export const signedAmount = (side: TradeReviewRow["side"], formatted: string) =>
  `${side === "buy" ? "+" : MINUS}${formatted}`;

/** Size of a trade relative to the largest trade, as a percentage. */
export function amountShare(amount: number, largest: number) {
  return largest > 0 ? clampPct((amount / largest) * 100) : 0;
}

export type FundingSegment = {
  key: "cash" | "sales" | "left";
  label: string;
  amount: number;
  pct: number;
};

/** How buy costs (gross plus fee) were funded, and what stays unspent. */
export function fundingSegments(rows: TradeReviewRow[], residualCash: number): FundingSegment[] {
  const buys = rows.filter((row) => row.side === "buy");
  const fromSales = buys.reduce((sum, row) => sum + row.fundedBySalesAmount, 0);
  const cost = buys.reduce((sum, row) => sum + row.grossAmount + row.estimatedFeeAmount, 0);
  const amounts = [
    ["cash", "Cash to invest", round2(cost - fromSales)],
    ["sales", "Sale proceeds", round2(fromSales)],
    ["left", "Left over", round2(residualCash)],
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

/** Plain-text funding line for the legend, naming a single source in words. */
export function fundingText(segments: FundingSegment[]) {
  const used = segments.filter((segment) => segment.amount > 0);
  if (used.length === 1 && used[0].key === "sales") return "All from sale proceeds";
  if (used.length === 1 && used[0].key === "cash") return "All from cash to invest";
  return "";
}
