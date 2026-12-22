import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { alignHistory } from "../src/alignment.ts";
import { getHistory } from "../src/history.ts";
import { interimCalendar } from "../src/market/interim-calendar.ts";
import { planTrades } from "../src/trade-plan.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

// Nothing in these paths may depend on the real date: run them with the system clock set far ahead.
for (const iso of ["2031-03-05T10:00:00Z", "2040-09-14T10:00:00Z"]) {
  test(`calendar, alignment, history cache and trade plan work with the clock at ${iso}`, async (t) => {
    mock.timers.enable({ apis: ["Date"], now: Date.parse(iso) });
    t.after(() => mock.timers.reset());
    const series = (ticker: string) => syntheticSeries(ticker);
    const aligned = alignHistory({ A: series("A"), B: series("B") }, 3, {
      calendar: interimCalendar,
    });
    assert.ok(aligned.returnDates.length > 700);
    assert.ok(aligned.endDate < iso.slice(0, 10) && aligned.endDate > "2031-02-20");
    assert.equal(aligned.stale, false);

    const database = new IDBFactory();
    let calls = 0;
    const fetcher = (async () => {
      calls++;
      return new Response(JSON.stringify(series("A")));
    }) as typeof fetch;
    await getHistory("A", { fetcher, database });
    await getHistory("A", { fetcher, database });
    assert.equal(calls, 1);
    await getHistory("A", { fetcher, database, now: Date.now() + 25 * 3_600_000 });
    assert.equal(calls, 2);

    const fee = { ratePercent: 0.25, minimum: 0.01 };
    const plan = planTrades({
      holdings: { A: 100 },
      targetWeights: { A: 0, B: 1 },
      currency: "ZAR",
      cashToInvest: 0,
      feeSchedule: new StandardFeeSchedule(fee, fee),
    });
    assert.equal(plan.trades.length, 2);
  });
}
