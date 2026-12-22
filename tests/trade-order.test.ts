import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planTrades } from "../src/trade-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";

const free = new StandardFeeSchedule(
  { ratePercent: 0, minimum: 0 },
  { ratePercent: 0, minimum: 0 },
);
const feeSchedules = { ZAR: free, USD: free };
const steps = (plan: ReturnType<typeof planTrades>) =>
  plan.trades.map((t) => [t.step, t.side, t.ticker, t.currency, t.grossAmount]);

test("a sell comes first when it funds a buy the wallet cannot yet pay for", () => {
  // Total R800 (R100 wallet): targets A 320, B 240, C 240. Sell A 180; B needs 160 and C 120,
  // and the R100 wallet pays for neither until the sale has happened.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    holdings: [
      { ticker: "A", value: 500, currency: "ZAR" },
      { ticker: "B", value: 80, currency: "ZAR" },
      { ticker: "C", value: 120, currency: "ZAR" },
    ],
    targetWeights: { A: 0.4, B: 0.3, C: 0.3 },
    wallets: [{ currency: "ZAR", amount: 100 }],
    feeSchedules,
  });
  assert.deepEqual(steps(plan), [
    [1, "sell", "A", "ZAR", 180],
    [2, "buy", "B", "ZAR", 160],
    [3, "buy", "C", "ZAR", 120],
  ]);
});

const twoWallets = {
  homeCurrency: "ZAR",
  fxRates: { USD: 10 },
  holdings: [
    { ticker: "A", value: 320, currency: "ZAR" },
    { ticker: "B", value: 30, currency: "ZAR" },
    { ticker: "D", value: 50, currency: "ZAR" },
    { ticker: "C", value: 0, currency: "USD" },
  ],
  targetWeights: { A: 0.4, B: 0.2, D: 0.2, C: 0.2 },
  wallets: [{ currency: "USD", amount: 10 }],
  feeSchedules,
};

test("steps interleave across currencies by how much each trade closes the gap", () => {
  // Total R500 (the US$10 wallet is R100). Targets A 200, B 100, D 100, C 100, so the gaps are
  // A +120 over, B -70, D -50, C -100: distance 120² + 70² + 50² + 100² = 31 800.
  // Step 1: sell A closes 14 400; buy C (paid by the US$10 wallet) closes 10 000; buys B and D
  //   have no ZAR yet. Sell A. Distance is now 17 400.
  // Step 2: buy C closes 10 000, B 4 900, D 2 500. The USD buy beats the next ZAR trades.
  // Steps 3 and 4: B, then D, paid by the R120 from the sale.
  const plan = planTrades(twoWallets);
  assert.deepEqual(steps(plan), [
    [1, "sell", "A", "ZAR", 120],
    [2, "buy", "C", "USD", 10],
    [3, "buy", "B", "ZAR", 70],
    [4, "buy", "D", "ZAR", 50],
  ]);
});

test("a large buy waits until two sells have paid for it", () => {
  // Total R540 (R40 wallet): targets A 54, B 54, C 405, D 27. Sell A 246 and B 146; C costs 405
  // and the wallet plus one sale reaches only R286 or R186, so C needs both sales.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    holdings: [
      { ticker: "A", value: 300, currency: "ZAR" },
      { ticker: "B", value: 200, currency: "ZAR" },
      { ticker: "C", value: 0, currency: "ZAR" },
      { ticker: "D", value: 0, currency: "ZAR" },
    ],
    targetWeights: { A: 0.1, B: 0.1, C: 0.75, D: 0.05 },
    wallets: [{ currency: "ZAR", amount: 40 }],
    feeSchedules,
  });
  assert.deepEqual(steps(plan), [
    [1, "sell", "A", "ZAR", 246],
    [2, "sell", "B", "ZAR", 146],
    [3, "buy", "C", "ZAR", 405],
    [4, "buy", "D", "ZAR", 27],
  ]);
});

test("the wallet balance never goes negative, fees included", () => {
  const plan = planTrades({
    ...twoWallets,
    feeSchedules: {
      ZAR: new StandardFeeSchedule({ ratePercent: 1, minimum: 0 }, { ratePercent: 1, minimum: 0 }),
      USD: free,
    },
  });
  const balance = new Map([
    ["USD", 10],
    ["ZAR", 0],
  ]);
  for (const t of plan.trades) {
    balance.set(t.currency, balance.get(t.currency)! + t.cashImpactAmount);
    assert.ok(balance.get(t.currency)! >= -1e-9, `${t.ticker} overdraws ${t.currency}`);
  }
});

test("order and names do not matter, including between equal trades", () => {
  const rename: Record<string, string> = { A: "Z", B: "Y", C: "X", D: "W" };
  const flip = {
    ...twoWallets,
    holdings: [...twoWallets.holdings].reverse().map((h) => ({ ...h, ticker: rename[h.ticker] })),
    targetWeights: Object.fromEntries(
      Object.entries(twoWallets.targetWeights)
        .reverse()
        .map(([k, w]) => [rename[k], w]),
    ),
  };
  const shape = (plan: ReturnType<typeof planTrades>) =>
    plan.trades.map((t) => [t.step, t.side, t.currency, t.grossAmount]);
  assert.deepEqual(shape(planTrades(flip)), shape(planTrades(twoWallets)));

  // R100 and US$10 (R100) wallets, two empty holdings with equal gaps. The tie goes to the larger
  // native amount (100 before 10), whatever the tickers are called.
  const tie = (zar: string, usd: string) =>
    planTrades({
      homeCurrency: "ZAR",
      fxRates: { USD: 10 },
      holdings: [
        { ticker: zar, value: 0, currency: "ZAR" },
        { ticker: usd, value: 0, currency: "USD" },
      ],
      targetWeights: { [zar]: 0.5, [usd]: 0.5 },
      wallets: [
        { currency: "USD", amount: 10 },
        { currency: "ZAR", amount: 100 },
      ],
      feeSchedules,
    });
  for (const [zar, usd] of [
    ["AAA", "ZZZ"],
    ["ZZZ", "AAA"],
  ]) {
    assert.deepEqual(
      tie(zar, usd).trades.map((t) => [t.step, t.currency, t.grossAmount]),
      [
        [1, "ZAR", 100],
        [2, "USD", 10],
      ],
    );
  }
});
