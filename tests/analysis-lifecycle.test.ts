import { test } from "node:test";
import { strict as assert } from "node:assert";
import { account, portfolioOf } from "./fixtures/accounts.ts";
import { createAnalysisLifecycle, type AnalysisState } from "../src/analysis-lifecycle.ts";
import type { Portfolio } from "../src/analysis.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";

const portfolio = (): Portfolio =>
  portfolioOf([
    account("ZAR", [{ ticker: "AAA", value: 100 }], {
      fees: { buyFee: 0.4, buyMinimum: 5, sellFee: 0.3, sellMinimum: 4 },
    }),
  ]);
const options = { lookbackYears: 3 as const, refresh: false, allowStale: false };
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const track = (lifecycle: ReturnType<typeof createAnalysisLifecycle>) => {
  const seen: AnalysisState[] = [];
  lifecycle.subscribe((state) => seen.push(state));
  return seen;
};

test("idle -> running -> failure, with the stale retry offered by type", async () => {
  const lifecycle = createAnalysisLifecycle(async () => {
    throw new StaleHistoryError("anything");
  });
  const seen = track(lifecycle);
  lifecycle.analyse(portfolio(), options);
  await settle();
  assert.deepEqual(
    seen.map((state) => state.status),
    ["idle", "running", "failure"],
  );
  assert.deepEqual(seen.at(-1), {
    status: "failure",
    message: "anything",
    offerStaleRetry: true,
  });
});

test("reset aborts the run and a superseded run never publishes", async () => {
  let signal!: AbortSignal;
  let fail!: () => void;
  const lifecycle = createAnalysisLifecycle(
    (_ticker, request) =>
      new Promise((_, reject) => {
        signal = request.signal;
        fail = () => reject(new StaleHistoryError("late"));
      }),
  );
  const seen = track(lifecycle);
  lifecycle.analyse(portfolio(), options);
  await settle();
  lifecycle.reset();
  fail();
  await settle();
  assert.equal(signal.aborted, true);
  assert.equal(seen.at(-1)?.status, "idle");
  assert.equal(
    seen.some((state) => state.status === "failure"),
    false,
  );
});

test("the run reads a copy of the portfolio taken when it started", async () => {
  const live = portfolio();
  let release!: () => void;
  const lifecycle = createAnalysisLifecycle(
    () => new Promise((_, reject) => (release = () => reject(new Error("stop")))),
  );
  lifecycle.analyse(live, options);
  live.wallets[0].holdings.length = 0;
  release();
  await settle();
  let last: AnalysisState | undefined;
  lifecycle.subscribe((state) => (last = state))();
  assert.equal(last?.status, "failure");
  assert.equal(last?.status === "failure" && last.message, "stop");
});

test("invalidate keeps a finished result as out of date; a failure or idle state is just reset; a new run clears the mark", async () => {
  const ok = createAnalysisLifecycle(async (symbol) => ({
    series: syntheticSeries(symbol, { currency: "ZAR" }),
    stale: false,
    storageAvailable: true,
  }));
  let last: AnalysisState | undefined;
  ok.subscribe((state) => (last = state));
  ok.invalidate();
  assert.equal(last?.status, "idle", "nothing to mark when idle");
  ok.analyse(portfolio(), { ...options, allowStale: true });
  await settle();
  await settle();
  assert.equal(last?.status === "success" && last.outdated, false);
  ok.invalidate();
  assert.equal(last?.status === "success" && last.outdated, true, "the result stays, marked");
  ok.analyse(portfolio(), { ...options, allowStale: true });
  assert.equal(last?.status, "running");
  await settle();
  await settle();
  assert.equal(last?.status === "success" && last.outdated, false);

  const failing = createAnalysisLifecycle(async () => {
    throw new StaleHistoryError("late");
  });
  failing.subscribe((state) => (last = state));
  failing.analyse(portfolio(), options);
  await settle();
  failing.invalidate();
  assert.equal(last?.status, "idle", "a failure is dropped by an edit");
});
