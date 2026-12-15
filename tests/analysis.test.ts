import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runAnalysis, snapshotAnalysisInput, type Portfolio } from "../src/analysis.ts";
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

test("the snapshot is unaffected by later portfolio edits", () => {
  const live = portfolio();
  const input = snapshotAnalysisInput(live, options);
  live.holdings[0].value = 999;
  live.holdings.push({ ticker: "BBB", value: 1 });
  assert.deepEqual(input.portfolio, portfolio());
});

test("a stale-history failure offers a retry by type, whatever its wording", async () => {
  const outcome = await runAnalysis(
    snapshotAnalysisInput(portfolio(), options),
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
    snapshotAnalysisInput(portfolio(), options),
    async () => {
      throw new Error("cached history is preserved; explicitly allow stale data");
    },
    new AbortController().signal,
  );
  assert.equal(outcome.kind === "failure" && outcome.offerStaleRetry, false);
});

test("no stale retry is offered once stale data is already allowed", async () => {
  const input = snapshotAnalysisInput(portfolio(), { ...options, allowStale: true });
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
    snapshotAnalysisInput(portfolio(), options),
    async (_ticker, { signal }) => {
      seen.push(signal);
      throw new Error("stop");
    },
    controller.signal,
  );
  assert.deepEqual(seen, [controller.signal]);
});
