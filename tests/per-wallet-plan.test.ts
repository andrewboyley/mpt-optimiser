import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planByCurrency as planTrades } from "./fixtures/currency-wallets.ts";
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
  // Rates keep every fee at or under 1% of its trade (JPY: the 50 minimum is 0.52% of 9 525).
  feeSchedules: { ZAR: schedule(1, 0), USD: schedule(0.5, 0.1), JPY: schedule(0.1, 50) },
};

test("each wallet funds only its own currency and sale proceeds stay in it", () => {
  const plan = planTrades(base);
  assert.deepEqual(
    plan.trades.map((t) => [t.side, t.ticker, t.currency, t.grossAmount, t.estimatedFeeAmount]),
    [
      ["buy", "CCC", "JPY", 9525, 50],
      ["sell", "BBB", "USD", 39.41, 0.2],
      ["buy", "DDD", "USD", 39.01, 0.2],
      ["buy", "AAA", "ZAR", 495.05, 4.95],
    ],
  );
  // Home gaps (R3 810 total; targets AAA 1 524, BBB 381, CCC 1 143, DDD 762): JPY closes 1 143² =
  // 1 306 449, USD about 531 441 + 575 756, ZAR 524² - 29² = 273 735. Wallets in that order.
  const ddd = plan.trades.find((t) => t.ticker === "DDD")!;
  assert.deepEqual([ddd.fundedByCashAmount, ddd.fundedBySalesAmount], [0, 39.21]);
});

test("totals per wallet use that currency's minor units, JPY in whole yen", () => {
  const { walletTotals } = planTrades(base);
  assert.deepEqual(
    walletTotals.map((w) => [w.currency, w.startAmount, w.salesAmount, w.purchasesAmount]),
    [
      ["ZAR", 500, 0, 495.05],
      ["JPY", 10000, 0, 9525],
      ["USD", 0, 39.41, 39.01],
    ],
  );
  const by = Object.fromEntries(walletTotals.map((w) => [w.currency, w]));
  assert.equal(by.JPY.residualAmount, 425);
  assert.equal(by.JPY.buyFeesAmount, 50);
  assert.equal(by.USD.sellFeesAmount, 0.2);
  assert.equal(by.USD.buyFeesAmount, 0.2);
  assert.equal(by.USD.residualAmount, 0);
  assert.equal(by.ZAR.residualAmount, 0);
});

test("plan-wide figures are in the home currency", () => {
  const plan = planTrades(base);
  // 50 yen x 0.12 + (0.20 + 0.20) x 18.5 + 4.95
  assert.equal(plan.totalFeesAmount, 18.35);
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

const stranded = {
  homeCurrency: "ZAR",
  fxRates: { USD: 10 },
  holdings: [
    { ticker: "AAA", value: 0, currency: "ZAR" },
    { ticker: "BBB", value: 0, currency: "ZAR" },
    { ticker: "CCC", value: 70, currency: "USD" },
  ],
  targetWeights: { AAA: 0.06, BBB: 0.3, CCC: 0.64 },
  wallets: [{ currency: "ZAR", amount: 300 }],
  feeSchedules: { ZAR: schedule(0, 0), USD: schedule(0, 0) },
};
const bought = (plan: ReturnType<typeof planTrades>) =>
  plan.trades.map((t) => [t.side, t.ticker, t.grossAmount, t.estimatedFeeAmount]);

test("a short wallet is spent on the most underweight holding first and levelled, not in ticker order", () => {
  // Gaps are R60 and R300 against R300 (the ZAR group closes 91 800, the USD sale 3 600, so ZAR is first): level 30 leaves R30 and R270, not R60 and R240.
  // CCC is US$6 over target, but the USD wallet has nothing to buy, so it is not sold.
  assert.deepEqual(bought(planTrades(stranded)), [
    ["buy", "BBB", 270, 0],
    ["buy", "AAA", 30, 0],
  ]);
  const tiny = planTrades({ ...stranded, wallets: [{ currency: "ZAR", amount: 100 }] });
  assert.deepEqual(bought(tiny), [["buy", "BBB", 100, 0]]);
});

test("the buy fee rate comes out of the money before the level is found", () => {
  const plan = planTrades({
    ...stranded,
    holdings: [...stranded.holdings.slice(0, 2), { ticker: "CCC", value: 69.7, currency: "USD" }],
    wallets: [{ currency: "ZAR", amount: 303 }],
    feeSchedules: { ZAR: schedule(1, 0), USD: schedule(0, 0) },
  });
  assert.deepEqual(
    bought(plan).filter(([side]) => side === "buy"),
    [
      ["buy", "BBB", 270, 2.7],
      ["buy", "AAA", 30, 0.3],
    ],
  );
  assert.equal(plan.walletTotals[0].residualAmount, 0);
});

test("a minimum fee over 1% of a small buy drops it and the money goes to the larger one", () => {
  // R1 minimum: levelling BBB 269 and AAA 29 leaves AAA's R1 fee at 3.4%, so AAA is dropped.
  // BBB alone: gross 299 + R1 fee = R300.
  const plan = planTrades({
    ...stranded,
    feeSchedules: { ZAR: schedule(0, 1), USD: schedule(0, 0) },
  });
  assert.deepEqual(bought(plan), [["buy", "BBB", 299, 1]]);
  assert.deepEqual(
    plan.skipped.map((s) => [s.ticker, s.reason]),
    [["AAA", "fee-over-1-percent"]],
  );
});

test("a buy too small to be worth its fee is left out of the level", () => {
  // Level 3 leaves AAA (target R3) with nothing to buy; BBB takes 994 + 5 of the R1 000.
  const plan = planTrades({
    ...stranded,
    holdings: [
      { ticker: "AAA", value: 0, currency: "ZAR" },
      { ticker: "BBB", value: 0, currency: "ZAR" },
    ],
    targetWeights: { AAA: 0.003, BBB: 0.997 },
    wallets: [{ currency: "ZAR", amount: 1000 }],
    feeSchedules: { ZAR: schedule(0, 5) },
  });
  assert.deepEqual(bought(plan), [["buy", "BBB", 994, 5]]);
});

test("amounts do not depend on ticker names or input order", () => {
  const input = {
    ...base,
    wallets: [
      { currency: "ZAR", amount: 120 },
      { currency: "JPY", amount: 3000 },
    ],
    feeSchedules: { ZAR: schedule(1, 0), USD: schedule(0.5, 0.1), JPY: schedule(0.1, 50) },
  };
  const rename: Record<string, string> = { AAA: "ZZZ", BBB: "YYY", CCC: "XXX", DDD: "WWW" };
  const shuffled = planTrades({
    ...input,
    holdings: [...input.holdings].reverse().map((h) => ({ ...h, ticker: rename[h.ticker] })),
    targetWeights: Object.fromEntries(
      Object.entries(input.targetWeights)
        .reverse()
        .map(([ticker, weight]) => [rename[ticker], weight]),
    ),
    wallets: [...input.wallets].reverse(),
  });
  const named = (plan: ReturnType<typeof planTrades>, back: (t: string) => string) =>
    Object.fromEntries(
      plan.trades.map((t) => [
        `${t.side}-${back(t.ticker)}`,
        [t.currency, t.grossAmount, t.estimatedFeeAmount, t.fundedBySalesAmount],
      ]),
    );
  const unname = Object.fromEntries(Object.entries(rename).map(([from, to]) => [to, from]));
  assert.deepEqual(
    named(shuffled, (t) => unname[t]),
    named(planTrades(input), (t) => t),
  );
});

test("rows follow the step order: closest to target at every step, never by name", () => {
  const plan = planTrades(base);
  assert.deepEqual(
    plan.trades.map((t) => [t.currency, t.step, t.ticker]),
    [
      ["JPY", 1, "CCC"],
      ["USD", 1, "BBB"],
      ["USD", 2, "DDD"],
      ["ZAR", 1, "AAA"],
    ],
  );
});

test("a currency whose money cannot reach target says so, in its own currency", () => {
  // At R360 the ZAR targets need R381.60; at R400 they fit.
  const short = planTrades({ ...stranded, wallets: [{ currency: "ZAR", amount: 360 }] });
  assert.deepEqual(short.limited, [{ walletId: "ZAR", currency: "ZAR", availableAmount: 360 }]);
  const fits = planTrades({ ...stranded, wallets: [{ currency: "ZAR", amount: 400 }] });
  // USD still needs US$0.40 of CCC and has no wallet; ZAR is no longer limited.
  assert.deepEqual(fits.limited, [{ walletId: "USD", currency: "USD", availableAmount: 0 }]);
});
