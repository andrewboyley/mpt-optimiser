import type { HistorySeries } from "../../../src/market/series-rule.ts";
import type { TradingCalendar } from "../../../src/market/trading-calendar.ts";
import { interimCalendar } from "../../../src/market/interim-calendar.ts";
import { sessionsBetween } from "../../../src/market/sessions.ts";
import { addDays, localDate } from "../../../src/market/dates.ts";

export const closeFor = (index: number, offset: number) =>
  100 +
  index * 0.03 +
  Math.sin(index * 0.1 + offset) * 6 +
  Math.cos(index * 0.043 + offset * 2) * 2;

/** A valid series on every calendar session before `today`; `skipLast` drops the latest session (a stale feed). */
export function syntheticSeries(
  symbol: string,
  {
    calendar = interimCalendar,
    currency = "ZAR",
    today = localDate(calendar.timezone),
    skipLast = 0,
    from = addDays(today, -366 * 4),
    retrievedAt = new Date().toISOString(),
  }: {
    calendar?: TradingCalendar;
    currency?: string;
    today?: string;
    skipLast?: number;
    from?: string;
    retrievedAt?: string;
  } = {},
): HistorySeries {
  const expected = sessionsBetween(calendar, from, addDays(today, -1));
  const dates = skipLast ? expected.slice(0, -skipLast) : expected;
  return {
    provider: "yahoo",
    symbol,
    currency,
    exchange: "Test Exchange",
    type: "EQUITY",
    timezone: calendar.timezone,
    unadjusted: false,
    retrievedAt,
    observations: dates.map((date, index) => ({ date, close: closeFor(index, symbol.length) })),
  };
}
