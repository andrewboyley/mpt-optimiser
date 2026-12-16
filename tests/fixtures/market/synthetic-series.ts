import type { MarketProfile } from "../../../src/market/profile.ts";
import type { HistorySeries } from "../../../src/market/series-rule.ts";
import { sessionsBetween } from "../../../src/market/sessions.ts";
import { addDays, localDate } from "../../../src/market/dates.ts";

export const closeFor = (index: number, offset: number) =>
  100 +
  index * 0.03 +
  Math.sin(index * 0.1 + offset) * 6 +
  Math.cos(index * 0.043 + offset * 2) * 2;

/** A valid series on every session before `today`; `skipLast` drops the latest session (a stale feed). */
export function syntheticSeries(
  market: MarketProfile,
  ticker: string,
  {
    today = localDate(market.calendar.timezone),
    skipLast = 0,
    from = addDays(today, -366 * 4),
    retrievedAt = new Date().toISOString(),
  } = {},
): HistorySeries {
  const expected = sessionsBetween(market.calendar, from, addDays(today, -1));
  const dates = skipLast ? expected.slice(0, -skipLast) : expected;
  return {
    provider: market.provider,
    symbol: market.symbolFor(ticker),
    currency: market.currency,
    sourceCurrency: Object.keys(market.sourceCurrencies).at(-1)!,
    timezone: market.calendar.timezone,
    adjustment: market.adjustment,
    retrievedAt,
    observations: dates.map((date, index) => ({ date, close: closeFor(index, ticker.length) })),
  };
}
