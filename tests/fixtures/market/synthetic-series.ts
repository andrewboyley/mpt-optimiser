import type { HistorySeries } from "../../../src/market/series-rule.ts";
import { addDays } from "../../../src/market/dates.ts";

export const closeFor = (index: number, offset: number) =>
  100 +
  index * 0.03 +
  Math.sin(index * 0.1 + offset) * 6 +
  Math.cos(index * 0.043 + offset * 2) * 2;

/** A valid series on every weekday before `today`; `skipLast` drops the latest days (a stale feed). */
export function syntheticSeries(
  symbol: string,
  {
    currency = "ZAR",
    today = new Date().toISOString().slice(0, 10),
    skipLast = 0,
    from = addDays(today, -366 * 4),
    retrievedAt = new Date().toISOString(),
  }: {
    currency?: string;
    today?: string;
    skipLast?: number;
    from?: string;
    retrievedAt?: string;
  } = {},
): HistorySeries {
  const expected: string[] = [];
  for (let date = from; date < today; date = addDays(date, 1)) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (day >= 1 && day <= 5) expected.push(date);
  }
  const dates = skipLast ? expected.slice(0, -skipLast) : expected;
  return {
    provider: "yahoo",
    symbol,
    currency,
    exchange: "Test Exchange",
    type: "EQUITY",
    timezone: "UTC",
    unadjusted: false,
    retrievedAt,
    observations: dates.map((date, index) => ({ date, close: closeFor(index, symbol.length) })),
  };
}
