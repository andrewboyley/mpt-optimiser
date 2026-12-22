import type { MarketProfile } from "../../../src/market/profile.ts";

// Offline second market: single currency and a different zone.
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
  timezone: "Pacific/Auckland",
};
