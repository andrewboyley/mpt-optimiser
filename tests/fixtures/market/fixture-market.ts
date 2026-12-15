import type { MarketProfile } from "../../../src/market/profile.ts";
import type { TradingCalendar } from "../../../src/market/trading-calendar.ts";

// Offline second market: single currency, a different zone, a short Monday–Thursday week.
const sessions: string[] = [];
for (let day = Date.UTC(2023, 0, 2); day <= Date.UTC(2025, 11, 31); day += 86_400_000) {
  const date = new Date(day);
  if (date.getUTCDay() >= 1 && date.getUTCDay() <= 4)
    sessions.push(date.toISOString().slice(0, 10));
}

export const fixtureCalendar: TradingCalendar = {
  name: "FIXTURE",
  timezone: "Pacific/Auckland",
  coverage: { start: "2023-01-01", end: "2025-12-31" },
  sessions,
};

export const fixtureMarket: MarketProfile = {
  name: "FIXTURE",
  provider: "fixture",
  providerExchange: "FX",
  tickerPattern: /^[a-z]{2,6}$/,
  symbolFor: (ticker) => `fx:${ticker}`,
  currency: "XTS",
  maxAmount: 1e10,
  sourceCurrencies: { XTS: 1 },
  adjustment: "adjusted-close",
  cacheKeyPrefix: "fixture",
  historyUrl: (ticker) => `/fixture/history/${ticker}`,
  calendar: fixtureCalendar,
};
