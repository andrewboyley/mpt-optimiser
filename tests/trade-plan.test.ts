import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";
import { StandardFeeSchedule, type FeeAssumption } from "../src/fees/standard-fee-schedule.ts";
import { optimiseHrp } from "../src/hrp.ts";

const noFee: FeeAssumption = { ratePercent: 0, minimum: 0 };

test("trade fee estimates round to cents and honor editable per-trade minimums", () => {
  const result = planTrades({
    holdings: { A: 100 },
    targetWeights: { A: 0, B: 1 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 0.25, minimum: 0.01 },
      { ratePercent: 0.25, minimum: 0.01 },
    ),
  });
  assert.deepEqual(
    result.trades.map(({ ticker, side, grossAmount, estimatedFeeAmount }) => ({
      ticker,
      side,
      grossAmount,
      estimatedFeeAmount,
    })),
    [
      { ticker: "A", side: "sell", grossAmount: 100, estimatedFeeAmount: 0.25 },
      { ticker: "B", side: "buy", grossAmount: 99.5, estimatedFeeAmount: 0.25 },
    ],
  );
  assert.equal(result.residualCashAmount, 0);
  assert.equal(result.estimateOnly, true);
});

test("one-cent trades use minimums and buys never exceed proceeds", () => {
  const result = planTrades({
    holdings: { A: 0.01 },
    targetWeights: { A: 0, B: 1 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: new StandardFeeSchedule(noFee, { ratePercent: 0, minimum: 0.01 }),
  });
  assert.deepEqual(result.trades, []);
  assert.equal(result.skipped[0].estimatedFeeAmount, 0.01);
});

test("the initial investment amount and net sales cover purchases plus estimated fees", () => {
  const result = planTrades({
    holdings: { A: 80, B: 20 },
    targetWeights: { A: 0.25, B: 0.75 },
    currency: "ZAR",
    cashToInvest: 10,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 0.25, minimum: 0.01 },
      { ratePercent: 0.25, minimum: 0.01 },
    ),
  });
  const sells = result.trades.filter(({ side }) => side === "sell");
  const buys = result.trades.filter(({ side }) => side === "buy");
  assert.ok(
    sells.every(({ ticker, grossAmount }) => grossAmount <= { A: 80, B: 20 }[ticker as "A" | "B"]),
  );
  assert.ok(
    buys.reduce((sum, trade) => sum + trade.grossAmount + trade.estimatedFeeAmount, 0) <=
      result.cashToInvestAmount +
        sells.reduce((sum, trade) => sum + trade.grossAmount - trade.estimatedFeeAmount, 0),
  );
  assert.equal(result.residualCashAmount, 0);
});

test("invalid weights, money, and editable fee assumptions fail closed", () => {
  const base = {
    holdings: { A: 1 },
    targetWeights: { A: 1 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: new StandardFeeSchedule(noFee, noFee),
  };
  assert.throws(() => planTrades({ ...base, targetWeights: { A: 0.9 } }), /sum to one/);
  assert.throws(() => planTrades({ ...base, cashToInvest: -1 }), /Wallet/);
  assert.throws(() => planTrades({ ...base, cashToInvest: Infinity }), /Wallet/);
  assert.throws(() => planTrades({ ...base, cashToInvest: 1e20 }), /supported precision/);
  assert.throws(
    () => new StandardFeeSchedule({ ratePercent: NaN, minimum: 0 }, noFee),
    /fee assumptions/,
  );
});

const flat = (minimum: number) =>
  new StandardFeeSchedule({ ratePercent: 0, minimum }, { ratePercent: 0, minimum });

test("a sell whose fee exceeds its value is skipped with a reason and the rest of the plan stands", () => {
  const plan = planTrades({
    holdings: { A: 503, B: 497 },
    targetWeights: { A: 0.5, B: 0.5 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: flat(5),
  });
  assert.deepEqual(plan.trades, []);
  assert.deepEqual(plan.skipped, [
    {
      walletId: "XTS",
      ticker: "A",
      currency: "XTS",
      side: "sell",
      grossAmount: 3,
      estimatedFeeAmount: 5,
      reason: "fee-not-below-value",
    },
  ]);
  assert.equal(plan.residualCashAmount, 0);
});

test("a sell whose fee equals its value nets nothing and is skipped", () => {
  const plan = planTrades({
    holdings: { A: 0.02, B: 0 },
    targetWeights: { A: 0, B: 1 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: flat(0.02),
  });
  assert.deepEqual(plan.trades, []);
  assert.equal(plan.skipped[0]?.ticker, "A");
  assert.equal(plan.netSaleProceedsAmount, 0);
});

test("a skipped sell adds no proceeds: other buys are funded by cash only and cash is conserved", () => {
  // Total R150: A 0 (R10 over), B 60 short. Sell A 10 at R0.40 is 4%, dropped. B: R50 buys 49.60 + 0.40.
  const plan = planTrades({
    holdings: { A: 10, B: 0, C: 90 },
    targetWeights: { A: 0, B: 0.4, C: 0.6 },
    currency: "ZAR",
    cashToInvest: 50,
    feeSchedule: flat(0.4),
  });
  const bought = plan.trades.reduce((sum, t) => sum + t.grossAmount + t.estimatedFeeAmount, 0);
  assert.deepEqual(
    plan.skipped.map((s) => s.ticker),
    ["A"],
  );
  assert.equal(plan.netSaleProceedsAmount, 0);
  assert.equal(Math.round((50 - bought - plan.residualCashAmount) * 100), 0);
});

test("changing trade fee estimates cannot change HRP inputs or weights", () => {
  const returns = { A: [0.01, -0.02, 0.03, -0.01], B: [-0.02, 0.01, -0.01, 0.02] };
  const original = structuredClone(returns);
  const weightsBefore = optimiseHrp(returns);
  const holdings = { A: 50, B: 50 };
  planTrades({
    holdings,
    targetWeights: weightsBefore,
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: new StandardFeeSchedule(noFee, noFee),
  });
  planTrades({
    holdings,
    targetWeights: weightsBefore,
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 1, minimum: 0.05 },
      { ratePercent: 1, minimum: 0.05 },
    ),
  });
  assert.deepEqual(returns, original);
  assert.deepEqual(optimiseHrp(returns), weightsBefore);
});

test("local HRP weights feed a manual cash-to-invest trade plan with explicit fees", () => {
  const weights = optimiseHrp({
    ETF5IT: [0.01, -0.02, 0.03, -0.01],
    STX40: [-0.02, 0.01, -0.01, 0.02],
  });
  const plan = planTrades({
    holdings: { ETF5IT: 100, STX40: 100 },
    targetWeights: weights,
    currency: "ZAR",
    cashToInvest: 25,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 0.25, minimum: 0.5 },
      { ratePercent: 0.4, minimum: 1 },
    ),
  });
  assert.ok(Math.abs(Object.values(weights).reduce((sum, weight) => sum + weight, 0) - 1) < 1e-12);
  assert.equal(plan.cashToInvestAmount, 25);
  assert.equal(plan.estimateOnly, true);
  assert.ok(plan.trades.every(({ estimatedFeeAmount }) => estimatedFeeAmount > 0));
});

test("funding attribution splits each buy between own cash and sale proceeds in cents", () => {
  const plan = planTrades({
    holdings: { A: 1000, B: 0, C: 0 },
    targetWeights: { A: 0.4, B: 0.3, C: 0.3 },
    currency: "ZAR",
    cashToInvest: 100,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 0, minimum: 0 },
      { ratePercent: 0, minimum: 0 },
    ),
  });
  const [sell, b, c] = plan.trades;
  assert.equal(plan.netSaleProceedsAmount, sell.cashImpactAmount);
  assert.deepEqual([b.fundedByCashAmount, b.fundedBySalesAmount], [100, b.grossAmount - 100]);
  assert.deepEqual([c.fundedByCashAmount, c.fundedBySalesAmount], [0, c.grossAmount]);
  assert.equal(plan.fundedBySalesAmount, b.fundedBySalesAmount + c.fundedBySalesAmount);
  assert.equal(sell.fundedBySalesAmount + sell.fundedByCashAmount, 0);
});
