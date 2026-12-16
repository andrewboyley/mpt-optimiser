import assert from "node:assert/strict";
import test from "node:test";
import { alignHistory } from "../src/alignment.ts";
import { addDays } from "../src/market/dates.ts";
import { sessionsBetween } from "../src/market/sessions.ts";
import { defaultMarket } from "../src/market/default.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";
import { fixtureMarket } from "./fixtures/market/fixture-market.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";
import type { HistorySeries } from "../src/market/series-rule.ts";

const isSession = defaultMarket.calendar.isSession;
const between = (from: string, to: string) => sessionsBetween(defaultMarket.calendar, from, to);
const today = "2026-12-04";
const jse = (ticker: string, skipLast = 0) =>
  syntheticSeries(defaultMarket, ticker, { today, skipLast });
const both = { ETF5IT: jse("ETF5IT"), STX40: jse("STX40") };
const options = { market: defaultMarket, today };

test("uses the latest completed session as the end and excludes the in-progress day", () => {
  const aligned = alignHistory(both, 3, options);
  assert.equal(aligned.endDate, "2026-12-03");
  assert.equal(aligned.stale, false);
  assert.ok(!aligned.dates.includes(today));
  assert.equal(aligned.returnDates.length, 749);
  assert.equal(aligned.dates.length, aligned.returnDates.length + 1);
  assert.ok(
    aligned.boundaryDate <= aligned.startDate && aligned.returnDates[0] > aligned.startDate,
  );
});

test("returns are equal adjacent-interval returns on shared dates", () => {
  const aligned = alignHistory(both, 3, options);
  aligned.returnDates.forEach((_, i) => {
    assert.equal(
      aligned.returns.ETF5IT[i],
      aligned.prices.ETF5IT[i + 1] / aligned.prices.ETF5IT[i] - 1,
    );
  });
  assert.equal(aligned.prices.STX40.length, aligned.dates.length);
});

test("a one-year window has its own boundary but the same end", () => {
  const three = alignHistory(both, 3, options);
  const one = alignHistory(both, 1, options);
  assert.equal(one.endDate, three.endDate);
  assert.ok(one.startDate > three.startDate);
});

test("a completed Friday stays the end over a weekend", () => {
  const aligned = alignHistory(
    { A: syntheticSeries(defaultMarket, "A", { today: "2026-12-05" }) },
    3,
    { market: defaultMarket, today: "2026-12-05" },
  );
  assert.equal(aligned.endDate, "2026-12-04");
});

test("a missing latest session is a StaleHistoryError unless stale data is allowed", () => {
  const feed = { ETF5IT: jse("ETF5IT"), STX40: jse("STX40", 1) };
  assert.throws(
    () => alignHistory(feed, 3, options),
    (error) => {
      assert.ok(error instanceof StaleHistoryError);
      assert.match((error as Error).message, /explicitly allow stale/);
      return true;
    },
  );
  const stale = alignHistory(feed, 3, { ...options, allowStale: true });
  assert.equal(stale.stale, true);
  assert.equal(stale.endDate, "2026-12-02");
  assert.equal(
    stale.returnDates.length,
    between(addDays(stale.startDate, 1), stale.endDate).length,
  );
});

test("a gap inside the window is rejected even when stale data is allowed", () => {
  const series = jse("ETF5IT");
  const aligned = alignHistory({ ETF5IT: series }, 3, options);
  const gap = aligned.returnDates[20];
  const gapped = { ...series, observations: series.observations.filter((r) => r.date !== gap) };
  assert.throws(
    () => alignHistory({ ETF5IT: gapped }, 3, { ...options, allowStale: true }),
    /missing expected JSE session/,
  );
});

test("a price on a non-session date inside the window is ignored and reported, not fatal", () => {
  const series = jse("ETF5IT");
  const holiday = "2025-12-25";
  assert.ok(!isSession(holiday));
  const observations = [...series.observations, { date: holiday, close: 100 }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const aligned = alignHistory({ ETF5IT: { ...series, observations } }, 3, options);
  assert.deepEqual(aligned.ignoredDates, { ETF5IT: [holiday] });
  assert.ok(!aligned.dates.includes(holiday));
  assert.deepEqual(aligned.returns, alignHistory({ ETF5IT: series }, 3, options).returns);
});

test("the day before a closure is fresh, not stale", () => {
  const series = syntheticSeries(defaultMarket, "A", { today: "2024-12-17" });
  const aligned = alignHistory({ A: series }, 1, { market: defaultMarket, today: "2024-12-17" });
  assert.equal(aligned.endDate, "2024-12-13");
  assert.equal(aligned.stale, false);
});

test("fails closed on short or invalid history", () => {
  assert.throws(() => alignHistory(both, 3, { ...options, today: "2026-02-30" }), /Invalid/);
  const short = { ...both.ETF5IT, observations: both.ETF5IT.observations.slice(-100) };
  assert.throws(() => alignHistory({ A: short }, 3, options));
  assert.throws(() => alignHistory({}, 3, options), /supported/);
  assert.throws(() => alignHistory(both, 2 as 1, options), /supported/);
  const dupe: HistorySeries = {
    ...both.ETF5IT,
    observations: [both.ETF5IT.observations[0], both.ETF5IT.observations[0]],
  };
  assert.throws(() => alignHistory({ ETF5IT: dupe }, 1, options), /unsupported history/);
  assert.throws(
    () => alignHistory({ ETF5IT: { ...both.ETF5IT, currency: "USD" } }, 3, options),
    /unsupported history/,
  );
});

test("a second market aligns through the same code with its own calendar and zone", () => {
  const day = "2025-06-12"; // Thursday, so the latest completed session is Wednesday the 11th
  const market = fixtureMarket;
  const series = (t: string, skipLast = 0) => syntheticSeries(market, t, { today: day, skipLast });
  const aligned = alignHistory({ abc: series("abc"), defg: series("defg") }, 1, {
    market,
    today: day,
  });
  assert.equal(aligned.endDate, "2025-06-11");
  assert.ok(
    aligned.dates.every((d) => [1, 2, 3, 4].includes(new Date(`${d}T00:00:00Z`).getUTCDay())),
  );
  assert.equal(
    aligned.returnDates.length,
    sessionsBetween(market.calendar, addDays(aligned.startDate, 1), aligned.endDate).length,
  );
  assert.throws(
    () => alignHistory({ abc: series("abc", 1) }, 1, { market, today: day }),
    StaleHistoryError,
  );
  const shortHistory = syntheticSeries(market, "abc", { today: day, from: "2025-01-01" });
  assert.throws(() => alignHistory({ abc: shortHistory }, 3, { market, today: day }), /too short/);
});
