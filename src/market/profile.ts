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

/** Trims and upper-cases, and drops the provider suffix users copy from quote pages (STX40.JO becomes STX40). */
export function normaliseTicker(market: MarketProfile, input: string) {
  const ticker = input.trim().toUpperCase();
  const probe = market.symbolFor("\0");
  const suffix = probe.startsWith("\0") ? probe.slice(1).toUpperCase() : "";
  return suffix && ticker.length > suffix.length && ticker.endsWith(suffix)
    ? ticker.slice(0, -suffix.length)
    : ticker;
}
