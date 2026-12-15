import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planTrades } from "../src/trade-plan.ts";
import { buildTradeReview, unavailableTradeReview } from "../src/trade-review.ts";
import { StandardFeeSchedule, type FeeAssumption } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimumZar = 0): FeeAssumption => ({ ratePercent, minimumZar });
const schedule = new StandardFeeSchedule(fee(0.5, 1), fee(0.5, 1));

test("a buy funded by planned sales is flagged with the amount drawn from sale proceeds", () => {
  const plan = planTrades({
    holdings: { A: 1000, B: 0 },
    targetWeights: { A: 0.5, B: 0.5 },
    cashToInvest: 0,
    feeSchedule: schedule,
  });
  const review = buildTradeReview(plan);
  assert.equal(review.kind, "ready");
  assert.deepEqual(
    review.rows.map((row) => [row.sideLabel, row.ticker]),
    [
      ["Sell", "A"],
      ["Buy", "B"],
    ],
  );
  const [sell, buy] = review.rows;
  assert.equal(sell.fundedBySalesZar, 0);
  assert.equal(buy.fundedBySalesZar, -buy.cashImpactZar);
  assert.equal(review.netSaleProceedsZar, sell.cashImpactZar);
  assert.equal(review.dependsOnSales, true);
  assert.match(review.settlementNote ?? "", /may not be available until the sales settle/);
  assert.equal(review.totalFeesZar, plan.totalFeesZar);
  assert.equal(review.residualCashZar, plan.residualCashZar);
});

test("a buy covered by cash to invest has no dependency or settlement note", () => {
  const plan = planTrades({
    holdings: { A: 500, B: 500 },
    targetWeights: { A: 0.5, B: 0.5 },
    cashToInvest: 0,
    feeSchedule: schedule,
  });
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 500 },
      targetWeights: { A: 0.5, B: 0.5 },
      cashToInvest: 500,
      feeSchedule: schedule,
    }),
  );
  assert.equal(buildTradeReview(plan).kind, "none");
  assert.equal(review.kind, "ready");
  assert.equal(review.dependsOnSales, false);
  assert.equal(review.settlementNote, undefined);
  assert.equal(review.rows[0].fundedBySalesZar, 0);
});

test("cash to invest is used before sale proceeds when both fund buys", () => {
  const plan = planTrades({
    holdings: { A: 1000, B: 0, C: 0 },
    targetWeights: { A: 0.4, B: 0.3, C: 0.3 },
    cashToInvest: 100,
    feeSchedule: new StandardFeeSchedule(fee(0), fee(0)),
  });
  const review = buildTradeReview(plan);
  const funded = review.rows.reduce((sum, row) => sum + row.fundedBySalesZar, 0);
  const buys = review.rows.filter((row) => row.side === "buy");
  const buyCost = buys.reduce((sum, row) => sum - row.cashImpactZar, 0);
  assert.ok(Math.abs(funded - (buyCost - 100)) < 1e-9);
  assert.equal(buys[0].fundedBySalesZar, buys[0].grossZar - 100);
  assert.equal(buys[1].fundedBySalesZar, buys[1].grossZar);
});

test("no trades gives an empty review that still reports cash", () => {
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 100 },
      targetWeights: { A: 1 },
      cashToInvest: 0,
      feeSchedule: schedule,
    }),
  );
  assert.equal(review.kind, "none");
  assert.deepEqual(review.rows, []);
  assert.equal(review.totalFeesZar, 0);
  assert.equal(review.residualCashZar, 0);
});

test("unavailable plans carry one finished message and the switch offer", () => {
  const review = unavailableTradeReview("Fee missing", "Switch to Standard.", true);
  assert.deepEqual(review, {
    kind: "unavailable",
    message: "Fee missing. Next step: Switch to Standard.",
    offerStandardSwitch: true,
  });
  assert.equal(unavailableTradeReview("Done.", "x", false).message, "Done. Next step: x");
});

test("the no-trade rule arrives as finished copy", () => {
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 100 },
      targetWeights: { A: 1 },
      cashToInvest: 0,
      feeSchedule: schedule,
    }),
  );
  assert.match(review.noTradeMessage ?? "", /^No trades needed\./);
});
