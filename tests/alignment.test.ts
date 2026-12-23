import assert from "node:assert/strict";
import test from "node:test";
import { alignHistory } from "../src/alignment.ts";
import { convertToHome } from "../src/home-currency.ts";
import { addDays } from "../src/market/dates.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";

type Row = { date: string; close: number };
const series = (
  from: string,
  to: string,
  weekdaysOnly: boolean,
  close = (_date: string) => 100,
) => {
  const observations: Row[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (!weekdaysOnly || (day >= 1 && day <= 5)) observations.push({ date, close: close(date) });
  }
  return { observations };
};
const today = "2026-12-22";
const crypto = (close?: (date: string) => number) =>
  series("2025-12-01", "2026-12-21", false, close);
const equity = () => series("2025-12-01", "2026-12-21", true, () => 50);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} vs ${b}`);

test("all-crypto history has one return per calendar day and 365 periods per year", () => {
  const aligned = alignHistory({ BTC: crypto(), ETH: crypto() }, 1, { today });
  assert.equal(aligned.endDate, "2026-12-21");
  assert.equal(aligned.boundaryDate, "2025-12-21");
  assert.equal(aligned.returnDates.length, 365);
  assert.equal(aligned.periodsPerYear, 365);
  assert.equal(aligned.stale, false);
});

test("equity plus crypto keeps only common dates and never fills the weekend", () => {
  const bump = (date: string) => (date === "2026-12-18" ? 110 : date === "2026-12-21" ? 121 : 100);
  const aligned = alignHistory({ BTC: crypto(bump), SPY: equity() }, 1, { today });
  assert.equal(aligned.boundaryDate, "2025-12-19");
  assert.equal(aligned.returnDates.length, 261);
  assert.equal(aligned.periodsPerYear, 261);
  assert.ok(aligned.dates.every((d) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())));
  near(aligned.returns.BTC.at(-1)!, 0.1);
  near(aligned.returns.SPY.at(-1)!, 0);
});

test("a gap over ten calendar days is rejected naming the asset and the dates", () => {
  const rows = (gapEnd: string) =>
    crypto().observations.filter((r) => r.date <= "2026-02-28" || r.date >= gapEnd);
  assert.throws(
    () => alignHistory({ BTC: { observations: rows("2026-03-16") }, ETH: crypto() }, 1, { today }),
    /BTC.*2026-02-28.*2026-03-16/,
  );
  alignHistory({ BTC: { observations: rows("2026-03-10") }, ETH: crypto() }, 1, { today });
});

test("history is stale more than four days after the latest common date, unless allowed", () => {
  const late = "2026-12-26";
  assert.throws(
    () => alignHistory({ BTC: crypto() }, 1, { today: late }),
    (error) =>
      error instanceof StaleHistoryError &&
      error.message ===
        "Prices are 5 days old (last close 2026-12-21). Refresh them, or use the old prices anyway.",
  );
  const stale = alignHistory({ BTC: crypto() }, 1, { today: late, allowStale: true });
  assert.equal(stale.stale, true);
  assert.equal(alignHistory({ BTC: crypto() }, 1, { today: "2026-12-25" }).stale, false);
});

test("a series that is too short for the window is rejected", () => {
  assert.throws(
    () => alignHistory({ BTC: series("2026-06-01", "2026-12-21", false) }, 1, { today }),
    /too short/,
  );
});

test("prices convert into the home currency on dates that have a rate", () => {
  const usd = {
    observations: [10, 11, 12].map((close, i) => ({ date: `2026-01-0${i + 1}`, close })),
  };
  const usdzar = {
    observations: [
      { date: "2026-01-01", close: 18 },
      { date: "2026-01-03", close: 19 },
    ],
  };
  assert.deepEqual(convertToHome(usd, usdzar).observations, [
    { date: "2026-01-01", close: 180 },
    { date: "2026-01-03", close: 228 },
  ]);
});
