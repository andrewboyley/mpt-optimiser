import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";
import { reviewAllocation } from "../src/allocation-review.ts";
import { StandardFeeSchedule, type FeeAssumption } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimum = 0): FeeAssumption => ({ ratePercent, minimum });
const schedule = new StandardFeeSchedule(fee(0.5, 1), fee(0.5, 1));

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
