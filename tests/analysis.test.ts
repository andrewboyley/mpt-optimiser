import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runAnalysis, type Portfolio } from "../src/analysis.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";

const portfolio = (): Portfolio => ({
  holdings: [{ ticker: "AAA", value: 100 }],
  cashToInvest: 0,
  buyFee: 0.4,
  buyMinimum: 5,
  sellFee: 0.3,
  sellMinimum: 4,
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
    offerStandardSwitch: false,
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
  for (const fees of [
    { buyMinimum: 1e17 },
    { buyFee: 1e308 },
    { sellFee: 100.5 },
    { sellMinimum: Number.POSITIVE_INFINITY },
  ]) {
    const outcome = await runAnalysis(
      { portfolio: { ...portfolio(), ...fees }, ...options },
      never,
      new AbortController().signal,
    );
    assert.equal(outcome.kind, "failure", JSON.stringify(fees));
    assert.match(outcome.kind === "failure" ? outcome.message : "", /fee/i);
  }
});
