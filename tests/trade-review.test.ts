import { test } from "node:test";
import { strict as assert } from "node:assert";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";
import { planByCurrency as planWallets } from "./fixtures/currency-wallets.ts";
import { buildTradeReview, unavailableTradeReview } from "../src/trade-review.ts";
import { StandardFeeSchedule, type FeeAssumption } from "../src/fees/standard-fee-schedule.ts";

const fee = (ratePercent: number, minimum = 0): FeeAssumption => ({ ratePercent, minimum });
const schedule = new StandardFeeSchedule(fee(0.5, 0.05), fee(0.5, 0.05));

test("a buy funded by planned sales is flagged with the amount drawn from sale proceeds", () => {
  const plan = planTrades({
    holdings: { A: 1000, B: 0 },
    targetWeights: { A: 0.5, B: 0.5 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: schedule,
  });
  const review = buildTradeReview(plan);
  assert.equal(review.kind, "ready");
  assert.deepEqual(
    review.rows.map((row) => [row.step, row.sideLabel, row.ticker]),
    [
      [1, "Sell", "A"],
      [2, "Buy", "B"],
    ],
  );
  const [sell, buy] = review.rows;
  assert.equal(sell.fundedBySalesAmount, 0);
  assert.equal(buy.fundedBySalesAmount, -buy.cashImpactAmount);
  assert.equal(review.netSaleProceedsAmount, sell.cashImpactAmount);
  assert.equal(review.dependsOnSales, true);
  assert.match(review.settlementNote ?? "", /sales may not settle first/);
  assert.equal(review.wallets[0].salesAmount, sell.grossAmount);
  assert.equal(review.wallets[0].purchasesAmount, buy.grossAmount);
  assert.equal(review.totalFeesAmount, plan.totalFeesAmount);
  assert.equal(review.residualCashAmount, plan.residualCashAmount);
});

test("a buy covered by cash to invest has no dependency or settlement note", () => {
  const plan = planTrades({
    holdings: { A: 500, B: 500 },
    targetWeights: { A: 0.5, B: 0.5 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: schedule,
  });
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 500 },
      targetWeights: { A: 0.5, B: 0.5 },
      currency: "ZAR",
      cashToInvest: 500,
      feeSchedule: schedule,
    }),
  );
  assert.equal(buildTradeReview(plan).kind, "none");
  assert.equal(review.kind, "ready");
  assert.equal(review.dependsOnSales, false);
  assert.equal(review.settlementNote, undefined);
  assert.equal(review.rows[0].fundedBySalesAmount, 0);
});

test("cash to invest is used before sale proceeds when both fund buys", () => {
  const plan = planTrades({
    holdings: { A: 1000, B: 0, C: 0 },
    targetWeights: { A: 0.4, B: 0.3, C: 0.3 },
    currency: "ZAR",
    cashToInvest: 100,
    feeSchedule: new StandardFeeSchedule(fee(0), fee(0)),
  });
  const review = buildTradeReview(plan);
  const funded = review.rows.reduce((sum, row) => sum + row.fundedBySalesAmount, 0);
  const buys = review.rows.filter((row) => row.side === "buy");
  const buyCost = buys.reduce((sum, row) => sum - row.cashImpactAmount, 0);
  assert.ok(Math.abs(funded - (buyCost - 100)) < 1e-9);
  assert.equal(buys[0].fundedBySalesAmount, buys[0].grossAmount - 100);
  assert.equal(buys[1].fundedBySalesAmount, buys[1].grossAmount);
});

test("no trades gives an empty review that still reports cash", () => {
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 100 },
      targetWeights: { A: 1 },
      currency: "ZAR",
      cashToInvest: 0,
      feeSchedule: schedule,
    }),
  );
  assert.equal(review.kind, "none");
  assert.deepEqual(review.rows, []);
  assert.equal(review.totalFeesAmount, 0);
  assert.equal(review.residualCashAmount, 0);
});

test("unavailable plans carry one finished message", () => {
  const review = unavailableTradeReview("Fee missing", "Switch to Standard.");
  assert.deepEqual(review, {
    kind: "unavailable",
    message: "Fee missing. Next step: Switch to Standard.",
  });
  assert.equal(unavailableTradeReview("Done.", "x").message, "Done. Next step: x");
});

test("the no-trade rule arrives as finished copy", () => {
  const review = buildTradeReview(
    planTrades({
      holdings: { A: 100 },
      targetWeights: { A: 1 },
      currency: "ZAR",
      cashToInvest: 0,
      feeSchedule: schedule,
    }),
  );
  assert.match(review.noTradeMessage ?? "", /^No trades needed\./);
});

test("amounts in the review text carry the plan's currency and its decimals", () => {
  const plan = planWallets({
    holdings: [
      { ticker: "A", value: 1000, currency: "JPY" },
      { ticker: "B", value: 0, currency: "JPY" },
    ],
    targetWeights: { A: 0.5, B: 0.5 },
    wallets: [{ currency: "JPY", amount: 0 }],
    feeSchedules: { JPY: new StandardFeeSchedule(fee(0), fee(0)) },
    fxRates: {},
    homeCurrency: "JPY",
  });
  const review = buildTradeReview(plan);
  assert.equal(review.homeCurrency, "JPY");
  assert.equal(review.settlementNote, "Buys use JP¥500 from sales; sales may not settle first.");
});

const twoWallets = (usd: number) =>
  planWallets({
    holdings: [
      { ticker: "AAA", value: 0, currency: "ZAR" },
      { ticker: "BBB", value: 0, currency: "USD" },
    ],
    targetWeights: { AAA: 0.5, BBB: 0.5 },
    wallets: [
      { currency: "ZAR", amount: 5000 },
      { currency: "USD", amount: usd },
    ],
    feeSchedules: {
      ZAR: new StandardFeeSchedule(fee(0), fee(0)),
      USD: new StandardFeeSchedule(fee(0), fee(0)),
    },
    fxRates: { USD: 10 },
    homeCurrency: "ZAR",
  });

test("a currency short of money says so in its own currency, and only then", () => {
  assert.equal(
    buildTradeReview(twoWallets(200)).limitedNote,
    "USD buys are limited to the US$200.00 in your USD wallet.",
  );
  assert.equal(buildTradeReview(twoWallets(500)).limitedNote, undefined);
});

test("funds from sales are named in the currency they were sold in", () => {
  assert.equal(buildTradeReview(twoWallets(500)).settlementNote, undefined);
  const plan = planWallets({
    holdings: [
      { ticker: "A", value: 1000, currency: "JPY" },
      { ticker: "B", value: 0, currency: "JPY" },
      { ticker: "C", value: 10, currency: "USD" },
    ],
    targetWeights: { A: 0.4, B: 0.4, C: 0.2 },
    wallets: [
      { currency: "JPY", amount: 0 },
      { currency: "USD", amount: 0 },
    ],
    feeSchedules: {
      JPY: new StandardFeeSchedule(fee(0), fee(0)),
      USD: new StandardFeeSchedule(fee(0), fee(0)),
    },
    fxRates: { USD: 100 },
    homeCurrency: "JPY",
  });
  assert.equal(
    buildTradeReview(plan).settlementNote,
    "Buys use JP¥200 from sales; sales may not settle first.",
  );
});

test("the review carries the step numbers and one plain line about the order", () => {
  const review = buildTradeReview(
    planWallets({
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
      feeSchedules: { ZAR: schedule, USD: schedule },
    }),
  );
  assert.deepEqual(
    review.rows.map((row) => [row.step, row.ticker]),
    [
      [1, "A"],
      [2, "B"],
      [3, "D"],
      [1, "C"],
    ],
  );
  assert.equal(
    review.orderNote,
    "Place each wallet's trades in this order. If you stop part-way, your portfolio stays as balanced as it can be.",
  );
});

test("a wallet whose overweight holdings cannot be redeployed in it says so, and fee-dropped trades are named", () => {
  const plan = planWallets({
    holdings: [
      { ticker: "AAPL", value: 300, currency: "USD" },
      { ticker: "MSFT", value: 50, currency: "USD" },
      { ticker: "NPN", value: 0, currency: "ZAR" },
    ],
    targetWeights: { AAPL: 0.1, MSFT: 0.1, NPN: 0.8 },
    wallets: [
      { currency: "USD", amount: 0 },
      { currency: "ZAR", amount: 100 },
    ],
    feeSchedules: { ZAR: new StandardFeeSchedule(fee(0), fee(0)), USD: schedule },
    fxRates: { USD: 10 },
    homeCurrency: "ZAR",
  });
  const review = buildTradeReview(plan);
  assert.equal(
    review.limitedNotes.USD,
    "USD wallet: AAPL and MSFT stay above target because its sale money could only sit as cash in this wallet.",
  );
});

test("a wallet that starts with no cash gets the gentle hint; one with cash does not", () => {
  const plan = planWallets({
    homeCurrency: "ZAR",
    fxRates: { USD: 18 },
    wallets: [
      { currency: "ZAR", amount: 0 },
      { currency: "USD", amount: 100 },
    ],
    holdings: [
      { ticker: "A", value: 1000, currency: "ZAR" },
      { ticker: "B", value: 0, currency: "ZAR" },
      { ticker: "C", value: 10, currency: "USD" },
      { ticker: "D", value: 0, currency: "USD" },
    ],
    targetWeights: { A: 0.2, B: 0.3, C: 0.2, D: 0.3 },
    feeSchedules: { ZAR: schedule, USD: schedule },
  });
  const review = buildTradeReview(plan);
  assert.equal(
    review.cashNotes.ZAR,
    "No cash to invest in this wallet, so it can only rebalance by selling to buy.",
  );
  assert.equal(review.cashNotes.USD, undefined);
});

test("every wallet gets a section; one with no trades says why and what happens to its cash", () => {
  const plan = planWallets({
    homeCurrency: "ZAR",
    fxRates: { USD: 18, GBP: 23 },
    wallets: [
      { currency: "ZAR", amount: 0 },
      { currency: "USD", amount: 200 },
      { currency: "GBP", amount: 100 },
    ],
    holdings: [
      { ticker: "AAA", value: 5000, currency: "ZAR" },
      { ticker: "BBB", value: 100, currency: "ZAR" },
      { ticker: "CCC", value: 100, currency: "ZAR" },
      { ticker: "AAPL", value: 300, currency: "USD" },
      { ticker: "MSFT", value: 100, currency: "USD" },
      { ticker: "VOD", value: 50, currency: "GBP" },
      { ticker: "GLEN", value: 50, currency: "GBP" },
    ],
    targetWeights: { AAA: 0.2, BBB: 0.2, CCC: 0.2, AAPL: 0.1, MSFT: 0.1, VOD: 0.1, GLEN: 0.1 },
    feeSchedules: {
      ZAR: schedule,
      USD: schedule,
      GBP: new StandardFeeSchedule(fee(0, 1), fee(0, 1)),
    },
  });
  const review = buildTradeReview(plan);
  assert.deepEqual(
    [...review.walletSections.map((s) => s.id)].sort(),
    review.wallets.map((w) => w.id).sort(),
    "one section per wallet",
  );
  const empty = review.walletSections.filter((s) => s.emptyReason);
  assert.ok(empty.length > 0, "a wallet without trades has a reason");
  for (const s of empty) assert.match(s.emptyReason!, /^No trades\. .*stays as cash\.$/);
  const usd = review.walletSections.find((s) => s.id === "USD")!;
  assert.ok(!review.rows.some((r) => r.walletId === "USD") ? !!usd.emptyReason : true);
});
