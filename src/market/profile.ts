import type { TradingCalendar } from "./trading-calendar.ts";

/** Everything specific to one market and its history provider; shared code reads only this. */
export type MarketProfile = {
  name: string;
  provider: string;
  /** Exchange code the provider must report for an instrument. */
  providerExchange: string;
  tickerPattern: RegExp;
  symbolFor: (ticker: string) => string;
  currency: string;
  /** Largest single amount, in `currency`, the app accepts; keeps every sum inside integer cents. */
  maxAmount: number;
  /** Quote currencies the provider may report, each with its divisor into `currency`. */
  sourceCurrencies: Readonly<Record<string, number>>;
  adjustment: string;
  cacheKeyPrefix: string;
  historyUrl: (ticker: string) => string;
  calendar: TradingCalendar;
};

export const isTicker = (market: MarketProfile, value: unknown): value is string =>
  typeof value === "string" && market.tickerPattern.test(value);

export const normaliseTicker = (input: string) => input.trim().toUpperCase();
