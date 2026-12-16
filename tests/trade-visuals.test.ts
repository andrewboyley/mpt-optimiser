import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  amountShare,
  fundingSegments,
  fundingText,
  showFundingBar,
  signedAmount,
  weightBar,
  weightScale,
} from "../src/trade-visuals.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

test("a growing weight fills from the current tick to the target on a 0 to max track", () => {
  const bar = weightBar(0.123, 0.201, 0.4);
  assert.equal(bar.direction, "up");
  assert.equal(bar.deltaText, "+7.8 pt");
  assert.equal(bar.targetText, "20.1%");
  assert.equal(bar.startPct, bar.tickPct);
  assert.ok(Math.abs(bar.widthPct - 19.5) < 1e-9);
  assert.equal(bar.label, "Weight 12.3% now, 20.1% target, increase 7.8 points");
});

test("a shrinking weight fills from the target up to the current tick with a true minus", () => {
  const bar = weightBar(0.5, 0.25, 0.5);
  assert.equal(bar.direction, "down");
  assert.equal(bar.deltaText, "\u221225.0 pt");
  assert.equal(bar.tickPct, 100);
  assert.equal(bar.startPct, 50);
  assert.equal(bar.widthPct, 50);
});

test("an unchanged or empty weight has no direction and no division by zero", () => {
  assert.equal(weightBar(0.1, 0.1004, 0.2).direction, "flat");
  assert.equal(weightBar(0.1, 0.1004, 0.2).deltaText, "0.0 pt");
  assert.deepEqual([weightBar(0, 0, 0).tickPct, weightBar(0, 0, 0).widthPct], [0, 0]);
});

test("the scale is the largest weight and amounts are relative to the largest trade", () => {
  assert.equal(
    weightScale([
      { currentWeight: 0.1, targetWeight: 0.3 },
      { currentWeight: 0.6, targetWeight: 0.2 },
    ]),
    0.6,
  );
  assert.equal(weightScale([]), 0);
  assert.equal(amountShare(250, 1000), 25);
  assert.equal(amountShare(5, 0), 0);
  assert.equal(signedAmount("buy", "1.00"), "+1.00");
  assert.equal(signedAmount("sell", "1.00"), "\u22121.00");
});

const buy = (grossAmount: number, fee: number, fundedBySalesAmount: number): TradeReviewRow => ({
  id: "b",
  ticker: "B",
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
  assert.equal(fundingText(sales), "All from sale proceeds");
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
  assert.equal(weightBar(0.98, 0.37, 0.98).currentText, "98.0%");
});
