import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planTrades } from "../src/trade-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimum: number) => ({ ratePercent, minimum });
const schedule = (rate: number, min: number) =>
  new StandardFeeSchedule(fee(rate, min), fee(rate, min));
const fxRates = { USD: 18.5, JPY: 0.12 };

const base = {
  homeCurrency: "ZAR",
  fxRates,
  holdings: [
    { ticker: "AAA", value: 1000, currency: "ZAR" },
    { ticker: "BBB", value: 60, currency: "USD" },
    { ticker: "CCC", value: 0, currency: "JPY" },
    { ticker: "DDD", value: 0, currency: "USD" },
  ],
  targetWeights: { AAA: 0.4, BBB: 0.1, CCC: 0.3, DDD: 0.2 },
  wallets: [
    { currency: "ZAR", amount: 500 },
    { currency: "JPY", amount: 10000 },
  ],
  feeSchedules: { ZAR: schedule(1, 5), USD: schedule(0.5, 1), JPY: schedule(0.1, 50) },
};

test("each wallet funds only its own currency and sale proceeds stay in it", () => {
  const plan = planTrades(base);
  assert.deepEqual(
    plan.trades.map((t) => [t.side, t.ticker, t.currency, t.grossAmount, t.estimatedFeeAmount]),
    [
      ["sell", "BBB", "USD", 39.41, 1],
      ["buy", "AAA", "ZAR", 495, 5],
      ["buy", "CCC", "JPY", 9525, 50],
      ["buy", "DDD", "USD", 37.41, 1],
    ],
  );
  const ddd = plan.trades.find((t) => t.ticker === "DDD")!;
  assert.deepEqual([ddd.fundedByCashAmount, ddd.fundedBySalesAmount], [0, 38.41]);
});

test("totals per wallet use that currency's minor units, JPY in whole yen", () => {
  const { walletTotals } = planTrades(base);
  assert.deepEqual(
    walletTotals.map((w) => [w.currency, w.startAmount, w.salesAmount, w.purchasesAmount]),
    [
      ["ZAR", 500, 0, 495],
      ["JPY", 10000, 0, 9525],
      ["USD", 0, 39.41, 37.41],
    ],
  );
  const by = Object.fromEntries(walletTotals.map((w) => [w.currency, w]));
  assert.equal(by.JPY.residualAmount, 425);
  assert.equal(by.JPY.buyFeesAmount, 50);
  assert.equal(by.USD.sellFeesAmount, 1);
  assert.equal(by.USD.buyFeesAmount, 1);
  assert.equal(by.USD.residualAmount, 0);
  assert.equal(by.ZAR.residualAmount, 0);
});

test("plan-wide figures are in the home currency", () => {
  const plan = planTrades(base);
  assert.equal(plan.totalFeesAmount, 48);
  assert.equal(plan.residualCashAmount, 51);
  assert.equal(plan.cashToInvestAmount, 1700);
  assert.equal(plan.targetValuesAmount.CCC, 1143);
});

test("a currency with no money buys nothing", () => {
  const plan = planTrades({
    ...base,
    holdings: [
      { ticker: "AAA", value: 1000, currency: "ZAR" },
      { ticker: "BBB", value: 0, currency: "USD" },
    ],
    targetWeights: { AAA: 0.5, BBB: 0.5 },
    wallets: [{ currency: "ZAR", amount: 1000 }],
  });
  assert.deepEqual(plan.trades, []);
  assert.equal(plan.walletTotals.find((w) => w.currency === "ZAR")!.residualAmount, 1000);
});

test("a currency without an FX rate fails closed", () => {
  assert.throws(() => planTrades({ ...base, fxRates: { USD: 18.5 } }), /FX rate for JPY/);
});
