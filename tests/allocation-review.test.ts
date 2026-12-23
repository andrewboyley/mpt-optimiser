import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";
import { reviewAllocation, targetMoves, weightMoves } from "../src/allocation-review.ts";
import { StandardFeeSchedule, type FeeAssumption } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimum = 0): FeeAssumption => ({ ratePercent, minimum });
const schedule = new StandardFeeSchedule(fee(0.5, 0.05), fee(0.5, 0.05));

const review = (
  holdings: Record<string, number>,
  targets: Record<string, number>,
  cash: number,
) => {
  const plan = planTrades({
    holdings,
    targetWeights: targets,
    currency: "ZAR",
    cashToInvest: cash,
    feeSchedule: schedule,
  });
  return { plan, allocation: reviewAllocation(holdings, targets, plan) };
};

test("now and after trades share one base, so a buy never shows a falling weight", () => {
  const { plan, allocation } = review({ AAA: 1000, BBB: 1000 }, { AAA: 0.55, BBB: 0.45 }, 100);
  for (const trade of plan.trades) {
    const row = allocation.rows.find((r) => r.ticker === trade.ticker)!;
    const delta = row.projectedWeight - row.currentWeight;
    if (trade.side === "buy") assert.ok(delta > 0, `buy ${trade.ticker} delta ${delta}`);
    else assert.ok(delta < 0, `sell ${trade.ticker} delta ${delta}`);
  }
});

test("an even split with new cash buys both without a zero or falling delta", () => {
  const { plan, allocation } = review({ AAA: 1000, BBB: 1000 }, { AAA: 0.5, BBB: 0.5 }, 100);
  assert.deepEqual(
    plan.trades.map((t) => t.side),
    ["buy", "buy"],
  );
  for (const row of allocation.rows) assert.ok(row.projectedWeight > row.currentWeight);
});

test("signed weight changes of all tickers plus the cash change net to zero", () => {
  const { allocation } = review(
    { AAA: 1000, BBB: 1000, CCC: 500 },
    { AAA: 0.3, BBB: 0.3, CCC: 0.4 },
    250,
  );
  const sum = allocation.rows.reduce((s, r) => s + r.projectedWeight - r.currentWeight, 0);
  const cash = allocation.projectedCashWeight - allocation.currentCashWeight;
  assert.ok(Math.abs(sum + cash) < 1e-9);
  const now =
    allocation.rows.reduce((s, r) => s + r.currentWeight, 0) + allocation.currentCashWeight;
  assert.ok(Math.abs(now - 1) < 1e-9);
});

test("with no cash to invest the current weights are shares of the holdings", () => {
  const { allocation } = review({ AAA: 80, BBB: 20 }, { AAA: 0.5, BBB: 0.5 }, 0);
  assert.equal(allocation.rows[0].currentWeight, 0.8);
  assert.equal(allocation.currentCashWeight, 0);
});

test("weight moves sort by target descending and state the move in points", () => {
  const rows = weightMoves({
    rows: [
      { ticker: "AAA", currentWeight: 0.5, targetWeight: 0.25, projectedWeight: 0.26, gap: -0.01 },
      { ticker: "BBB", currentWeight: 0.1, targetWeight: 0.5, projectedWeight: 0.5, gap: 0 },
      { ticker: "CCC", currentWeight: 0.4, targetWeight: 0.25, projectedWeight: 0.24, gap: 0.01 },
    ],
    currentCashWeight: 0,
    projectedCashWeight: 0,
  });
  assert.deepEqual(
    rows.map((r) => r.ticker),
    ["BBB", "AAA", "CCC"],
  );
  assert.equal(rows[0].moveText, "+40.0 pt");
  assert.equal(rows[1].moveText, "\u221225.0 pt");
  assert.equal(rows[0].label, "BBB: now 10.0%, target 50.0%, increase 40.0 points");
  assert.equal(rows[1].label, "AAA: now 50.0%, target 25.0%, decrease 25.0 points");
});

test("a move under 0.05 points reads as no change", () => {
  const [row] = weightMoves({
    rows: [
      { ticker: "AAA", currentWeight: 0.2501, targetWeight: 0.25, projectedWeight: 0.25, gap: 0 },
    ],
    currentCashWeight: 0,
    projectedCashWeight: 0,
  });
  assert.equal(row.moveText, "0.0 pt");
  assert.equal(row.label, "AAA: now 25.0%, target 25.0%, no change");
});

test("without a plan the moves are target only, sorted, and say no current weight", () => {
  const rows = targetMoves({ AAA: 0.3, BBB: 0.7 });
  assert.deepEqual(
    rows.map((r) => r.ticker),
    ["BBB", "AAA"],
  );
  assert.equal(rows[0].label, "BBB: target 70.0%");
  assert.equal(rows[0].moveText, "");
});
