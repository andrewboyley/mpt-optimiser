import type { MarketProfile } from "../../../src/market/profile.ts";
import type { TradingCalendar } from "../../../src/market/trading-calendar.ts";

// Offline second market: single currency, a different zone, a short Monday–Thursday week and its own holiday.
export const fixtureCalendar: TradingCalendar = {
  name: "FIXTURE",
  timezone: "Pacific/Auckland",
  isSession: (date) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day >= 1 && day <= 4 && date.slice(5) !== "06-03";
  },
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
