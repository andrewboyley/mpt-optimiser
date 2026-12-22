import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planTrades } from "../src/trade-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";

const free = new StandardFeeSchedule(
  { ratePercent: 0, minimum: 0 },
  { ratePercent: 0, minimum: 0 },
);
const feeSchedules = { w1: free, w2: free };
const rows = (plan: ReturnType<typeof planTrades>) =>
  plan.trades.map((t) => [t.walletId, t.step, t.side, t.ticker, t.grossAmount]);

test("a symbol held in two wallets is one asset: the later wallet does not buy past the target", () => {
  // Two ZAR wallets, free fees. w1 "Main": cash 100, holds A 100. w2 "TFSA": cash 100, holds A 0, B 0.
  // Total R300, weights A and B 0.5 each, so each target is R150 and A is R50 short, B R150 short.
  // Planning order is total value, largest first: w1 (R200) before w2 (R100).
  // w1 buys A 50 (A is then at target). w2 sees A at target, so it buys no A, only B: its R100.
  // Treated independently w2 would buy A 50 too and leave A at R200.
  // Group order: w2 closes 150² - 50² = 20 000, w1 closes 50² = 2 500, so w2 is first.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    wallets: [
      { id: "w1", name: "Main", currency: "ZAR", amount: 100 },
      { id: "w2", name: "TFSA", currency: "ZAR", amount: 100 },
    ],
    holdings: [
      { ticker: "A", value: 100, currency: "ZAR", walletId: "w1" },
      { ticker: "A", value: 0, currency: "ZAR", walletId: "w2" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w2" },
    ],
    targetWeights: { A: 0.5, B: 0.5 },
    feeSchedules,
  });
  assert.deepEqual(rows(plan), [
    ["w2", 1, "buy", "B", 100],
    ["w1", 1, "buy", "A", 50],
  ]);
  assert.deepEqual(
    plan.walletTotals.map((w) => [w.id, w.name, w.residualAmount]),
    [
      ["w1", "Main", 50],
      ["w2", "TFSA", 0],
    ],
  );
});

test("two wallets in one currency stay separate: one wallet's sale does not fund the other", () => {
  // Total R300, A and B 0.5 each: targets R150. w1 holds A 300 and sells 150; w2 holds B 0 with no
  // cash, so it buys nothing and w1's R150 stays in w1.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    wallets: [
      { id: "w1", name: "Main", currency: "ZAR", amount: 0 },
      { id: "w2", name: "TFSA", currency: "ZAR", amount: 0 },
    ],
    holdings: [
      { ticker: "A", value: 300, currency: "ZAR", walletId: "w1" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w2" },
    ],
    targetWeights: { A: 0.5, B: 0.5 },
    feeSchedules,
  });
  assert.deepEqual(rows(plan), [["w1", 1, "sell", "A", 150]]);
  assert.deepEqual(
    plan.walletTotals.map((w) => [w.id, w.residualAmount]),
    [
      ["w1", 150],
      ["w2", 0],
    ],
  );
  assert.deepEqual(plan.limited, [{ walletId: "w2", currency: "ZAR", availableAmount: 0 }]);
});

test("each wallet uses its own fees", () => {
  // Same shape as above with w1 charging 10% on buys: w1 R110 buys A 100 + fee 10, w2 free buys 100.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    wallets: [
      { id: "w1", name: "Main", currency: "ZAR", amount: 110 },
      { id: "w2", name: "TFSA", currency: "ZAR", amount: 100 },
    ],
    holdings: [
      { ticker: "A", value: 0, currency: "ZAR", walletId: "w1" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w2" },
    ],
    targetWeights: { A: 0.5, B: 0.5 },
    feeSchedules: {
      w1: new StandardFeeSchedule({ ratePercent: 10, minimum: 0 }, { ratePercent: 0, minimum: 0 }),
      w2: free,
    },
  });
  assert.deepEqual(
    plan.trades.map((t) => [t.walletId, t.ticker, t.grossAmount, t.estimatedFeeAmount]).sort(),
    [
      ["w1", "A", 100, 10],
      ["w2", "B", 100, 0],
    ],
  );
});
