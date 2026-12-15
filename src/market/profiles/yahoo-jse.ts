import { jseCalendar } from "../calendars/jse.ts";
import type { MarketProfile } from "../profile.ts";

export const yahooJse: MarketProfile = {
  name: "JSE",
  provider: "yahoo",
  providerExchange: "JNB",
  tickerPattern: /^[A-Z0-9][A-Z0-9.-]{0,19}$/,
  symbolFor: (ticker) => `${ticker}.JO`,
  currency: "ZAR",
  maxAmount: 1e10,
  sourceCurrencies: { ZAc: 100, ZAR: 1 },
  adjustment: "adjusted-close",
  cacheKeyPrefix: "yahoo",
  historyUrl: (ticker) => `/api/history?symbol=${encodeURIComponent(ticker)}`,
  calendar: jseCalendar,
};
