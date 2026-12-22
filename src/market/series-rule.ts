import { z } from "zod";
import { isIsoDate } from "./dates.ts";
import { isTicker, type MarketProfile } from "./profile.ts";

export type HistoryObservation = { date: string; close: number };
export type HistorySeries = {
  provider: string;
  symbol: string;
  currency: string;
  sourceCurrency: string;
  timezone: string;
  adjustment: string;
  /** True when the provider had no adjusted close and close was used. */
  unadjusted?: boolean;
  retrievedAt: string;
  observations: HistoryObservation[];
};

/** The one rule for observations: real dates, strictly ascending, positive finite closes. */
export const observationsSchema = z
  .array(
    z.object({ date: z.string().refine(isIsoDate, "Invalid date."), close: z.number().positive() }),
  )
  .refine(
    (rows) => rows.every((row, index) => index === 0 || rows[index - 1].date < row.date),
    "Dates must be strictly ascending.",
  );

const historySeriesSchema = (market: MarketProfile, ticker: string) =>
  z.object({
    provider: z.literal(market.provider),
    symbol: z.literal(market.symbolFor(ticker)),
    currency: z.literal(market.currency),
    sourceCurrency: z.string().refine((value) => Object.hasOwn(market.sourceCurrencies, value)),
    timezone: z.literal(market.calendar.timezone),
    adjustment: z.literal(market.adjustment),
    unadjusted: z.boolean().optional(),
    retrievedAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
    observations: observationsSchema.min(1),
  });

/** Validates a history series for one ticker of a market; throws on any violation. */
export function parseHistorySeries(
  market: MarketProfile,
  ticker: string,
  value: unknown,
): HistorySeries {
  if (!isTicker(market, ticker)) throw new Error(`Invalid ${market.name} ticker: ${ticker}`);
  const result = historySeriesSchema(market, ticker).safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new Error(
    `Invalid history response at ${issue.path.join(".") || "root"}: ${issue.message}`,
  );
}
