import assert from "node:assert/strict";
import test from "node:test";
import { alignHistory } from "../src/alignment.ts";
import { defaultMarket } from "../src/market/default.ts";
import { sessionsBetween } from "../src/market/sessions.ts";
import type { HistorySeries } from "../src/market/series-rule.ts";
import { fixtureMarket } from "./fixtures/market/fixture-market.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

const jse = defaultMarket.calendar;
const closedOn = (series: HistorySeries, date: string): HistorySeries => ({
  ...series,
  observations: series.observations.filter((row) => row.date !== date),
});

test("JSE rules give weekday sessions minus public holidays, with shifts and Easter days", () => {
  const closed = (...dates: string[]) => dates.every((d) => !jse.isSession(d));
  assert.ok(closed("2027-03-22", "2027-03-26", "2027-03-29")); // 21 Mar is a Sunday, so Monday; Good Friday; Family Day
  assert.ok(closed("2028-04-14", "2028-04-17", "2028-12-25", "2028-12-26"));
  assert.ok(closed("2035-03-23", "2035-03-26", "2035-12-17")); // 16 Dec is a Sunday, so Monday
  assert.ok(closed("2023-12-16", "2023-12-17")); // weekend
  assert.ok(jse.isSession("2035-12-24") && jse.isSession("2035-12-31")); // shortened days still trade
});

test("the shipped 2023 to 2027 sessions are reproduced, including the 2026 election day", () => {
  const sessions = sessionsBetween(jse, "2023-01-01", "2027-12-31");
  assert.equal(sessions.length, 1249);
  assert.equal(sessions[0], "2023-01-03");
  for (const day of ["2023-12-15", "2024-05-29", "2026-11-04"]) assert.ok(!sessions.includes(day));
});

test("windows far beyond the old cutoff resolve without a coverage limit", () => {
  assert.equal(sessionsBetween(jse, "2028-01-01", "2028-12-31").length, 250);
  assert.equal(sessionsBetween(jse, "2035-01-01", "2035-12-31").length, 250);
  assert.equal(sessionsBetween(jse, "2099-01-01", "2099-12-31").length > 240, true);
});

test("a session no instrument priced is a closure: dropped and reported", () => {
  const today = "2030-06-10";
  const day = "2030-05-14";
  assert.ok(jse.isSession(day));
  const make = (t: string) => syntheticSeries(defaultMarket, t, { today });
  const aligned = alignHistory({ A: closedOn(make("A"), day), B: closedOn(make("B"), day) }, 1, {
    market: defaultMarket,
    today,
  });
  assert.deepEqual(aligned.closedDates, [day]);
  assert.ok(!aligned.dates.includes(day));
  assert.equal(aligned.stale, false);
});

test("a session missing for only some instruments stays a data error", () => {
  const today = "2030-06-10";
  const day = "2030-05-14";
  const make = (t: string) => syntheticSeries(defaultMarket, t, { today });
  assert.throws(
    () =>
      alignHistory({ A: closedOn(make("A"), day), B: make("B") }, 1, {
        market: defaultMarket,
        today,
      }),
    new RegExp(`A is missing expected JSE session ${day}`),
  );
});

test("a single instrument cannot tell a closure from a gap and fails closed naming the date", () => {
  const today = "2030-06-10";
  const day = "2030-05-14";
  const series = closedOn(syntheticSeries(defaultMarket, "A", { today }), day);
  assert.throws(
    () => alignHistory({ A: series }, 1, { market: defaultMarket, today }),
    new RegExp(`${day}.*single instrument`),
  );
});

test("a missing latest session is stale, not a closure", () => {
  const today = "2030-06-10";
  const make = (t: string) => syntheticSeries(defaultMarket, t, { today, skipLast: 1 });
  assert.throws(
    () => alignHistory({ A: make("A"), B: make("B") }, 1, { market: defaultMarket, today }),
    /latest completed/,
  );
});

test("exchange calendars are isolated: each market keeps its own week and holiday", () => {
  assert.ok(jse.isSession("2025-06-13") && !fixtureMarket.calendar.isSession("2025-06-13")); // Friday
  assert.ok(jse.isSession("2025-06-03") && !fixtureMarket.calendar.isSession("2025-06-03")); // fixture holiday
  const aligned = alignHistory(
    { abc: syntheticSeries(fixtureMarket, "abc", { today: "2040-06-12" }) },
    1,
    { market: fixtureMarket, today: "2040-06-12" },
  );
  assert.deepEqual(aligned.closedDates, []);
  assert.ok(aligned.dates.every((d) => fixtureMarket.calendar.isSession(d)));
});
