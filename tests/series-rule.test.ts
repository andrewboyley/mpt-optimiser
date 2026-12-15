import assert from "node:assert/strict";
import test from "node:test";
import { defaultMarket } from "../src/market/default.ts";
import { parseHistorySeries } from "../src/market/series-rule.ts";
import { fixtureMarket } from "./fixtures/market/fixture-market.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

const jse = () => syntheticSeries(defaultMarket, "ETF5IT", { today: "2024-02-01" });
const withRows = (observations: unknown[]) => ({ ...jse(), observations });

test("accepts a valid series for each market adapter", () => {
  assert.equal(parseHistorySeries(defaultMarket, "ETF5IT", jse()).symbol, "ETF5IT.JO");
  const other = syntheticSeries(fixtureMarket, "abc", { today: "2024-02-01" });
  assert.equal(parseHistorySeries(fixtureMarket, "abc", other).symbol, "fx:abc");
});

test("a market only accepts its own series", () => {
  assert.throws(() => parseHistorySeries(fixtureMarket, "abc", jse()), /Invalid/);
  assert.throws(() =>
    parseHistorySeries(defaultMarket, "ETF5IT", syntheticSeries(fixtureMarket, "abc")),
  );
});

test("rejects tickers outside the market's pattern", () => {
  for (const ticker of ["../NPN", "etf5it", "", "A".repeat(21)])
    assert.throws(() => parseHistorySeries(defaultMarket, ticker, jse()), /ticker/);
});

test("rejects wrong symbol, currency, zone, adjustment and source currency", () => {
  for (const patch of [
    { symbol: "NPN.JO" },
    { currency: "USD" },
    { timezone: "UTC" },
    { adjustment: "close" },
    { sourceCurrency: "USD" },
    { provider: "other" },
    { retrievedAt: "later" },
  ])
    assert.throws(() => parseHistorySeries(defaultMarket, "ETF5IT", { ...jse(), ...patch }));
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
    assert.throws(() => parseHistorySeries(defaultMarket, "ETF5IT", withRows(rows)));
  assert.throws(() => parseHistorySeries(defaultMarket, "ETF5IT", null));
});
