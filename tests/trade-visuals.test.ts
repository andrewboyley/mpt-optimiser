import { formatMoney } from "../src/format.ts";
import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  amountShare,
  conversionText,
  fundingSegments,
  feeFlag,
  fundingText,
  showFundingBar,
  summaryFigures,
  signedAmount,
  weightBar,
  weightScale,
} from "../src/trade-visuals.ts";
import { buildTradeReview } from "../src/trade-review.ts";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

const row = (currentWeight: number, projectedWeight: number, targetWeight = projectedWeight) => ({
  currentWeight,
  projectedWeight,
  targetWeight,
});

test("a growing weight fills from now to after trades with the target as a marker", () => {
  const bar = weightBar(row(0.123, 0.201, 0.2), 0.4);
  assert.equal(bar.direction, "up");
  assert.equal(bar.deltaText, "+7.80 pt");
  assert.equal(bar.currentText, "12.30%");
  assert.equal(bar.afterText, "20.10%");
  assert.equal(bar.targetText, "20.00%");
  assert.equal(bar.startPct, bar.tickPct);
  assert.ok(Math.abs(bar.widthPct - 19.5) < 1e-9);
  assert.equal(
    bar.label,
    "Weight 12.30% now, 20.10% after trades, target 20.00%, increase 7.80 points",
  );
});

test("a shrinking weight fills from after trades up to now with a true minus", () => {
  const bar = weightBar(row(0.5, 0.25), 0.5);
  assert.equal(bar.direction, "down");
  assert.equal(bar.deltaText, "\u221225.00 pt");
  assert.equal(bar.tickPct, 100);
  assert.equal(bar.startPct, 50);
  assert.equal(bar.widthPct, 50);
});

test("an unchanged or empty weight has no direction and no division by zero", () => {
  assert.equal(weightBar(row(0.1, 0.1), 0.2).direction, "flat");
  assert.equal(weightBar(row(0.1, 0.1), 0.2).deltaText, "0.00 pt");
  const empty = weightBar(row(0, 0), 0);
  assert.deepEqual([empty.tickPct, empty.widthPct], [0, 0]);
});

test("a change below one hundredth of a point is still shown with its sign", () => {
  assert.equal(weightBar(row(0.1, 0.100004), 0.2).deltaText, "+<0.01 pt");
  assert.equal(weightBar(row(0.1, 0.099996), 0.2).deltaText, "\u2212<0.01 pt");
});

test("the scale is the largest weight and amounts are relative to the largest trade", () => {
  assert.equal(weightScale([row(0.1, 0.3, 0.2), row(0.6, 0.2, 0.2)]), 0.6);
  assert.equal(weightScale([]), 0);
  assert.equal(amountShare(250, 1000), 25);
  assert.equal(amountShare(5, 0), 0);
  assert.equal(signedAmount("buy", "1.00"), "+1.00");
  assert.equal(signedAmount("sell", "1.00"), "\u22121.00");
});

const buy = (grossAmount: number, fee: number, fundedBySalesAmount: number): TradeReviewRow => ({
  id: "b",
  ticker: "B",
  currency: "XTS",
  side: "buy",
  sideLabel: "Buy",
  grossAmount,
  estimatedFeeAmount: fee,
  cashImpactAmount: -(grossAmount + fee),
  fundedBySalesAmount,
});

test("funding splits buy costs between cash and sale proceeds and adds what is left", () => {
  const segments = fundingSegments([buy(80, 2, 30)], 18);
  assert.deepEqual(
    segments.map((s) => [s.key, s.amount, s.pct]),
    [
      ["cash", 52, 52],
      ["sales", 30, 30],
      ["left", 18, 18],
    ],
  );
  assert.equal(
    fundingSegments([], 0).every((s) => s.pct === 0),
    true,
  );
});

test("a single funding source shows no bar and is named in words", () => {
  const sales = fundingSegments([buy(80, 2, 82)], 0);
  assert.equal(showFundingBar(sales), false);
  assert.equal(fundingText(sales), "All from sales after sell fees");
  assert.equal(fundingText(fundingSegments([buy(80, 2, 0)], 0)), "All from cash to invest");
});

test("cash, sale proceeds and leftover cash each get a segment that sums to the whole", () => {
  const segments = fundingSegments([buy(100, 1, 40), { ...buy(50, 1, 0), id: "c" }], 9);
  assert.deepEqual(
    segments.map((s) => [s.key, s.amount]),
    [
      ["cash", 112],
      ["sales", 40],
      ["left", 9],
    ],
  );
  assert.equal(showFundingBar(segments), true);
  assert.ok(Math.abs(segments.reduce((sum, s) => sum + s.pct, 0) - 100) < 1e-9);
});

test("a trade whose fee is above 1% is flagged in words, a larger fee than the trade says so", () => {
  assert.equal(feeFlag(buy(0.73, 1, 0)), "Fee over trade value");
  assert.equal(feeFlag(buy(100, 1.5, 0)), "Fee over 1%");
  assert.equal(feeFlag(buy(1000, 5, 0)), undefined);
});

test("every funding figure reconciles with a labelled summary figure", () => {
  const schedule = new StandardFeeSchedule(
    { ratePercent: 0.5, minimum: 300 },
    { ratePercent: 0.5, minimum: 1 },
  );
  const plan = planTrades({
    holdings: { AAA: 1000, BBB: 10, CCC: 10 },
    targetWeights: { AAA: 0.37, BBB: 0.316, CCC: 0.314 },
    currency: "ZAR",
    cashToInvest: 300,
    feeSchedule: schedule,
  });
  const review = buildTradeReview(plan);
  const figures = Object.fromEntries(
    summaryFigures(review.wallets[0]).map((f) => [f.label, f.amount]),
  );
  const [cash, sales, left] = fundingSegments(review.rows, review.residualCashAmount);
  const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.011, `${a} vs ${b}`);
  close(cash.amount + sales.amount, figures["Purchases"] + figures["Buy fees"]);
  close(figures["Sales"] - figures["Sell fees"], review.netSaleProceedsAmount);
  close(left.amount, figures["Residual cash"]);
  close(cash.amount, review.cashToInvestAmount);
  close(
    figures["Sales"] - figures["Sell fees"] + review.cashToInvestAmount,
    figures["Purchases"] + figures["Buy fees"] + figures["Residual cash"],
  );
});

test("a conversion reads as one line with both amounts, the rate and the fee in the paying currency", () => {
  assert.equal(
    conversionText({
      kind: "convert",
      from: "ZAR",
      to: "USD",
      fromAmount: 1000,
      toAmount: 54.05,
      rate: 18.5,
      fee: 5,
    }),
    "Convert ZAR\u00a01,000.00 \u2192 US$54.05 at 18.5, fee ZAR\u00a05.00",
  );
});
