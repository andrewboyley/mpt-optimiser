import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runAnalysis, type Portfolio } from "../src/analysis.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

const fees = { buyFee: 0.4, buyMinimum: 5, sellFee: 0.3, sellMinimum: 4 };
const portfolio = (): Portfolio => ({
  holdings: [{ ticker: "AAA", value: 100, currency: "ZAR" }],
  wallets: [{ currency: "ZAR", amount: 0 }],
  fees: { ZAR: fees },
});
const options = { lookbackYears: 3 as const, refresh: false, allowStale: false };

test("a stale-history failure offers a retry by type, whatever its wording", async () => {
  const outcome = await runAnalysis(
    { portfolio: portfolio(), ...options },
    async () => {
      throw new StaleHistoryError("anything at all");
    },
    new AbortController().signal,
  );
  assert.deepEqual(outcome, {
    kind: "failure",
    message: "anything at all",
    offerStaleRetry: true,
  });
});

test("matching words in an ordinary error do not offer a stale retry", async () => {
  const outcome = await runAnalysis(
    { portfolio: portfolio(), ...options },
    async () => {
      throw new Error("cached history is preserved; explicitly allow stale data");
    },
    new AbortController().signal,
  );
  assert.equal(outcome.kind === "failure" && outcome.offerStaleRetry, false);
});

test("no stale retry is offered once stale data is already allowed", async () => {
  const input = { portfolio: portfolio(), ...options, allowStale: true };
  const outcome = await runAnalysis(
    input,
    async () => {
      throw new StaleHistoryError("x");
    },
    new AbortController().signal,
  );
  assert.equal(outcome.kind === "failure" && outcome.offerStaleRetry, false);
});

test("each history request carries the run's abort signal", async () => {
  const controller = new AbortController();
  const seen: AbortSignal[] = [];
  await runAnalysis(
    { portfolio: portfolio(), ...options },
    async (_ticker, { signal }) => {
      seen.push(signal);
      throw new Error("stop");
    },
    controller.signal,
  );
  assert.deepEqual(seen, [controller.signal]);
});

test("out-of-range fee settings fail the analysis with a message instead of rejecting", async () => {
  const never = async () => {
    throw new Error("history must not be requested");
  };
  for (const bad of [
    { buyMinimum: 1e17 },
    { buyFee: 1e308 },
    { sellFee: 100.5 },
    { sellMinimum: Number.POSITIVE_INFINITY },
  ]) {
    const outcome = await runAnalysis(
      { portfolio: { ...portfolio(), fees: { ZAR: { ...fees, ...bad } } }, ...options },
      never,
      new AbortController().signal,
    );
    assert.equal(outcome.kind, "failure", JSON.stringify(bad));
    assert.match(outcome.kind === "failure" ? outcome.message : "", /fee/i);
  }
});

const never = async () => {
  throw new Error("history must not be requested");
};

test("mixed currencies analyse in the home currency; the planner alone waits for the next update", async () => {
  const mixed = {
    holdings: [
      { ticker: "AAA", value: 100, currency: "ZAR" },
      { ticker: "BB", value: 100, currency: "USD" },
    ],
    wallets: [
      { currency: "ZAR", amount: 0 },
      { currency: "USD", amount: 5 },
    ],
    fees: { ZAR: fees, USD: fees },
  };
  const outcome = await runAnalysis(
    { portfolio: mixed, ...options },
    async (symbol) => ({
      series: syntheticSeries(symbol, { currency: symbol === "BB" ? "USD" : "ZAR" }),
      stale: false,
      storageAvailable: true,
    }),
    new AbortController().signal,
    async () => ({
      series: syntheticSeries("USDZAR", { currency: "ZAR" }),
      stale: false,
      storageAvailable: true,
    }),
  );
  assert.equal(outcome.kind, "success", outcome.kind === "failure" ? outcome.message : "");
  if (outcome.kind !== "success") return;
  assert.equal(outcome.analysis.homeCurrency, "ZAR");
  assert.equal(outcome.analysis.tradeReview.kind, "unavailable");
});

test("an all-USD portfolio with a USD wallet analyses and plans in USD", async () => {
  const usd = {
    holdings: [
      { ticker: "AAA", value: 700, currency: "USD" },
      { ticker: "BB", value: 300, currency: "USD" },
    ],
    wallets: [{ currency: "USD", amount: 50 }],
    fees: { USD: { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 } },
  };
  const outcome = await runAnalysis(
    { portfolio: usd, ...options },
    async (symbol) => ({
      series: syntheticSeries(symbol, { currency: "USD" }),
      stale: false,
      storageAvailable: true,
    }),
    new AbortController().signal,
  );
  assert.equal(outcome.kind, "success");
  if (outcome.kind !== "success") return;
  assert.equal(outcome.analysis.tradeReview.kind === "unavailable", false);
  const { weights } = outcome.analysis;
  assert.ok(Math.abs(weights.AAA + weights.BB - 1) < 1e-9);
});
