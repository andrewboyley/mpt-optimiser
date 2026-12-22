import assert from "node:assert/strict";
import test from "node:test";
import { parseHistorySeries } from "../src/market/series-rule.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

const good = () => syntheticSeries("ETF5IT.JO", { today: "2024-02-01" });
const withRows = (observations: unknown[]) => ({ ...good(), observations });

test("accepts a valid series for the requested symbol", () => {
  assert.equal(parseHistorySeries("ETF5IT.JO", good()).symbol, "ETF5IT.JO");
  const crypto = { ...syntheticSeries("BTC-USD", { today: "2024-02-01", currency: "USD" }) };
  assert.equal(parseHistorySeries("BTC-USD", crypto).currency, "USD");
});

test("a series only answers for its own symbol", () => {
  assert.throws(() => parseHistorySeries("NPN.JO", good()), /symbol/);
});

test("rejects symbols outside the symbol pattern", () => {
  for (const symbol of ["../NPN", "etf5it", "", "A".repeat(33)])
    assert.throws(() => parseHistorySeries(symbol, good()), /symbol/);
});

test("rejects bad provider metadata", () => {
  for (const patch of [
    { currency: "" },
    { currency: 5 },
    { exchange: undefined },
    { type: "" },
    { timezone: "" },
    { unadjusted: "no" },
    { provider: "" },
    { retrievedAt: "later" },
  ])
    assert.throws(() => parseHistorySeries("ETF5IT.JO", { ...good(), ...patch }));
});

test("rejects empty, unordered, duplicate, impossible-date and non-positive observations", () => {
  for (const rows of [
    [],
    [
      { date: "2024-01-03", close: 1 },
      { date: "2024-01-02", close: 1 },
    ],
    [
      { date: "2024-01-02", close: 1 },
      { date: "2024-01-02", close: 1 },
    ],
    [{ date: "2024-02-30", close: 1 }],
    [{ date: "2024-01-02", close: 0 }],
    [{ date: "2024-01-02", close: -1 }],
    [{ date: "2024-01-02", close: Number.NaN }],
    [{ date: "2024-01-02", close: "1" }],
    [null],
  ])
    assert.throws(() => parseHistorySeries("ETF5IT.JO", withRows(rows)));
  assert.throws(() => parseHistorySeries("ETF5IT.JO", null));
});
