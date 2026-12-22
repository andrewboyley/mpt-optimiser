import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { runAnalysis, type Portfolio } from "../src/analysis.ts";
import { addDays } from "../src/market/dates.ts";
import type { HistoryResult, HistorySeries } from "../src/history.ts";

// Weekday closes alternate between `low` and `high`; weekends carry a decoy price that common dates must ignore.
const fixture = (
  symbol: string,
  currency: string,
  { weekdaysOnly, low, high, unadjusted = false, cycle = 2 },
  rows = (date: string, weekday: boolean, index: number) => ({
    date,
    close: weekday ? (index % cycle === 1 ? high : low) : 999,
  }),
): HistoryResult => {
  const observations = [];
  let index = 0;
  for (let date = "2025-12-01"; date <= "2026-12-21"; date = addDays(date, 1)) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekday = day >= 1 && day <= 5;
    if (weekday || !weekdaysOnly) observations.push(rows(date, weekday, weekday ? index : 0));
    if (weekday) index++;
  }
  const series = {
    provider: "fixture",
    symbol,
    currency,
    sourceCurrency: currency,
    timezone: "UTC",
    adjustment: unadjusted ? "close" : "adjusted-close",
    unadjusted,
    retrievedAt: "2026-12-22T00:00:00Z",
    observations,
  } as HistorySeries;
  return { series, stale: false, storageAvailable: true };
};

const noFees = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
const portfolio: Portfolio = {
  holdings: [
    { ticker: "BTC-USD", value: 1000, currency: "USD" },
    { ticker: "SAP.DE", value: 0, currency: "EUR" },
  ],
  wallets: [
    { currency: "USD", amount: 0 },
    { currency: "EUR", amount: 0 },
  ],
  fees: { USD: noFees, EUR: noFees },
};
const histories: Record<string, HistoryResult> = {
  "BTC-USD": fixture("BTC-USD", "USD", {
    weekdaysOnly: false,
    low: 100,
    high: 110,
    unadjusted: true,
  }),
  "SAP.DE": fixture("SAP.DE", "EUR", { weekdaysOnly: true, low: 50, high: 60, cycle: 3 }),
};
const eurusd = fixture("EURUSD=X", "USD", { weekdaysOnly: true, low: 2, high: 2 });

test("mixed crypto, equity and FX fixture annualises on common weekday observations", async (t) => {
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-22T10:00:00Z") });
  t.after(() => mock.timers.reset());
  const outcome = await runAnalysis(
    { portfolio, lookbackYears: 1, refresh: false, allowStale: false },
    async (ticker) => histories[ticker],
    new AbortController().signal,
    async (base, quote) => {
      assert.equal(`${base}${quote}=X`, "EURUSD=X");
      return eurusd;
    },
  );
  assert.equal(outcome.kind, "success", outcome.kind === "failure" ? outcome.message : "");
  if (outcome.kind !== "success") return;
  const { analysis } = outcome;
  assert.equal(analysis.homeCurrency, "USD");
  assert.equal(analysis.periodsPerYear, 261);
  assert.equal(analysis.startDate, "2025-12-21");
  assert.equal(analysis.endDate, "2026-12-21");
  assert.deepEqual(analysis.unadjusted, ["BTC-USD"]);
  // Returns alternate +10% (131 times) and -1/11 (130 times): sample variance 0.0091464804..., times 261, root.
  assert.ok(Math.abs(analysis.risk.volatility.current! - 1.5450667962773255) < 1e-9);
});
