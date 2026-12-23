import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planTrades } from "../src/trade-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimum: number) => ({ ratePercent, minimum });
const free = new StandardFeeSchedule(fee(0, 0), fee(0, 0));
const usdFees = new StandardFeeSchedule(fee(0.25, 1), fee(0.25, 1));
const rows = (plan: ReturnType<typeof planTrades>) =>
  plan.trades.map((t) => [t.walletId, t.step, t.side, t.ticker, t.grossAmount]);

// ZAR R2 000 cash: NPN 6 000, STX 1 500. TFSA R400 cash: SBK 900. USD US$200 cash (US$1 minimum
// fee): AAPL 300, MSFT 50. US$1 = R20, so the total is R9 500 + R1 300 + R11 000 = R21 800.
const render = (targetWeights: Record<string, number>) =>
  planTrades({
    homeCurrency: "ZAR",
    fxRates: { USD: 20 },
    wallets: [
      { id: "zar", name: "ZAR", currency: "ZAR", amount: 2000 },
      { id: "tfsa", name: "TFSA", currency: "ZAR", amount: 400 },
      { id: "usd", name: "USD", currency: "USD", amount: 200 },
    ],
    holdings: [
      { ticker: "NPN", value: 6000, currency: "ZAR", walletId: "zar" },
      { ticker: "STX", value: 1500, currency: "ZAR", walletId: "zar" },
      { ticker: "SBK", value: 900, currency: "ZAR", walletId: "tfsa" },
      { ticker: "AAPL", value: 300, currency: "USD", walletId: "usd" },
      { ticker: "MSFT", value: 50, currency: "USD", walletId: "usd" },
    ],
    targetWeights,
    feeSchedules: { zar: free, tfsa: free, usd: usdFees },
  });

test("a wallet whose holdings are all overweight makes no trades and keeps its cash", () => {
  // Targets (of R21 800): NPN .30 = 6 540 (short 540), STX .25 = 5 450 (short 3 950), SBK .22 =
  // 4 796 (short 3 896), AAPL .20 = 4 360 (over 1 640), MSFT .03 = 654 (over 346).
  // USD has nothing to buy, so selling would only idle cash: no USD trades, US$200 stays.
  // ZAR: STX and NPN need 3 950 and 540 against R2 000, no sells: level 1 950, only STX, buy 2 000.
  // TFSA: SBK short 3 896, R400 cash: buy 400. ZAR closes 3 950² - 1 950² = 11 800 000, TFSA
  // 3 896² - 3 496² = 2 960 000, so ZAR is first.
  const plan = render({ NPN: 0.3, STX: 0.25, SBK: 0.22, AAPL: 0.2, MSFT: 0.03 });
  assert.deepEqual(rows(plan), [
    ["zar", 1, "buy", "STX", 2000],
    ["tfsa", 1, "buy", "SBK", 400],
  ]);
  const usd = plan.walletTotals.find((w) => w.id === "usd")!;
  assert.deepEqual([usd.salesAmount, usd.purchasesAmount, usd.residualAmount], [0, 0, 200]);
  assert.deepEqual(plan.aboveTarget, [
    { walletId: "usd", ticker: "AAPL" },
    { walletId: "usd", ticker: "MSFT" },
  ]);
  assert.deepEqual(plan.skipped, []);
});

test("an underweight holding in the wallet is bought with its cash; the overweight one is not sold", () => {
  // Targets: NPN .25 = 5 450 (over 550), STX .20 = 4 360 (short 2 860), SBK .20 = 4 360 (short
  // 3 460), AAPL .20 = US$218 (over US$82), MSFT .15 = US$163.50 (short US$113.50).
  // USD: MSFT 113.50 + fee max(0.28, 1) = US$114.50 is under the US$200 cash, so nothing is sold
  // (the fee is 0.88% of the buy). US$85.50 is left and AAPL stays above target.
  // ZAR: STX needs 2 860 against R2 000; the 860 gap is wider than the NPN excess 550, so all 550
  // is sold; 2 550 buys STX down to a R310 shortfall. TFSA buys SBK 400.
  // Group reductions: ZAR 550² + 2 860² - 310² = 8 386 000; USD 2 270² = 5 152 900; TFSA
  // 3 460² - 3 060² = 2 608 000.
  const plan = render({ NPN: 0.25, STX: 0.2, SBK: 0.2, AAPL: 0.2, MSFT: 0.15 });
  assert.deepEqual(rows(plan), [
    ["zar", 1, "sell", "NPN", 550],
    ["zar", 2, "buy", "STX", 2550],
    ["usd", 1, "buy", "MSFT", 113.5],
    ["tfsa", 1, "buy", "SBK", 400],
  ]);
  const usd = plan.walletTotals.find((w) => w.id === "usd")!;
  assert.deepEqual([usd.salesAmount, usd.buyFeesAmount, usd.residualAmount], [0, 1, 85.5]);
  assert.deepEqual(plan.aboveTarget, [{ walletId: "usd", ticker: "AAPL" }]);
});

test("a wallet sells only what its own buys need, not everything it holds above target", () => {
  // w1 R100 cash, A 300; w2 A 300; both free. Total R700: A .4 = 280 (over 320), B .6 = 420.
  // w1 (larger) needs B 420 with R100: sells all its 300 of A, buys 400 and is R20 short.
  // w2 then needs B 20 and sees A 20 over: sells 20 of its 300 and buys 20.
  // Group reductions: w1 320² - 20² + 420² - 20² = 278 000; w2 320² - 300² + 420² - 400² = 28 800.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    wallets: [
      { id: "w1", name: "Main", currency: "ZAR", amount: 100 },
      { id: "w2", name: "TFSA", currency: "ZAR", amount: 0 },
    ],
    holdings: [
      { ticker: "A", value: 300, currency: "ZAR", walletId: "w1" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w1" },
      { ticker: "A", value: 300, currency: "ZAR", walletId: "w2" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w2" },
    ],
    targetWeights: { A: 0.4, B: 0.6 },
    feeSchedules: { w1: free, w2: free },
  });
  assert.deepEqual(rows(plan), [
    ["w1", 1, "sell", "A", 300],
    ["w1", 2, "buy", "B", 400],
    ["w2", 1, "sell", "A", 20],
    ["w2", 2, "buy", "B", 20],
  ]);
});

test("a trade whose fee is over 1% of its value is dropped and its money is not counted", () => {
  // One wallet, R200 cash, A 1 000, B 0, sells cost 1.2%: total R1 200, A .5 = 600 (over 400),
  // B .5 = 600 (short 600). Selling A 400 costs R4.80, 1.2% of it: dropped with the new reason.
  // B is then paid from cash only: R200, nothing from sales.
  const plan = planTrades({
    homeCurrency: "ZAR",
    fxRates: {},
    wallets: [{ id: "w", name: "Main", currency: "ZAR", amount: 200 }],
    holdings: [
      { ticker: "A", value: 1000, currency: "ZAR", walletId: "w" },
      { ticker: "B", value: 0, currency: "ZAR", walletId: "w" },
    ],
    targetWeights: { A: 0.5, B: 0.5 },
    feeSchedules: { w: new StandardFeeSchedule(fee(0, 0), fee(1.2, 0)) },
  });
  assert.deepEqual(rows(plan), [["w", 1, "buy", "B", 200]]);
  assert.deepEqual(plan.skipped, [
    {
      walletId: "w",
      ticker: "A",
      currency: "ZAR",
      side: "sell",
      grossAmount: 400,
      estimatedFeeAmount: 4.8,
      reason: "fee-over-1-percent",
    },
  ]);
  assert.deepEqual(
    [plan.trades[0].fundedByCashAmount, plan.trades[0].fundedBySalesAmount],
    [200, 0],
  );
  assert.equal(plan.fundedBySalesAmount, 0);
});

test("a buy whose fee is over 1% is dropped too", () => {
  // Total US$1 050: A .95 = 997.50 (short 47.50), B .05 = 52.50 (short 52.50). US$100 cash levels
  // both at 1: A 46.50 and B 51.50, each with a US$1 fee (about 2%). A's ratio is higher, so it is
  // dropped first; B is re-planned alone at its full 52.50, still 1.9%, and dropped.
  const plan = planTrades({
    homeCurrency: "USD",
    fxRates: {},
    wallets: [{ id: "w", name: "USD", currency: "USD", amount: 100 }],
    holdings: [
      { ticker: "A", value: 950, currency: "USD", walletId: "w" },
      { ticker: "B", value: 0, currency: "USD", walletId: "w" },
    ],
    targetWeights: { A: 0.95, B: 0.05 },
    feeSchedules: { w: usdFees },
  });
  assert.deepEqual(plan.trades, []);
  assert.deepEqual(plan.skipped, [
    {
      walletId: "w",
      ticker: "A",
      currency: "USD",
      side: "buy",
      grossAmount: 46.5,
      estimatedFeeAmount: 1,
      reason: "fee-over-1-percent",
    },
    {
      walletId: "w",
      ticker: "B",
      currency: "USD",
      side: "buy",
      grossAmount: 52.5,
      estimatedFeeAmount: 1,
      reason: "fee-over-1-percent",
    },
  ]);
});
