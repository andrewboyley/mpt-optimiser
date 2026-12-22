import { test } from "node:test";
import { strict as assert } from "node:assert";
import { account, portfolioOf } from "./fixtures/accounts.ts";
import { createAnalysisLifecycle, type AnalysisState } from "../src/analysis-lifecycle.ts";
import type { Portfolio } from "../src/analysis.ts";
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
