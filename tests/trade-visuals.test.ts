import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  amountShare,
  fundingSegments,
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
