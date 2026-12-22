import { z } from "zod";
import { isIsoDate } from "./dates.ts";
import { isSymbol } from "./symbol.ts";

export type HistoryObservation = { date: string; close: number };
export type HistorySeries = {
  provider: string;
  /** The full provider symbol the series was confirmed for. */
  symbol: string;
  /** Major currency the closes are in. */
  currency: string;
  exchange: string;
  type: string;
  timezone: string;
  /** True when no adjusted close existed and plain closes are used. */
  unadjusted: boolean;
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

const historySeriesSchema = (symbol: string) =>
  z.object({
    provider: z.string().min(1),
    symbol: z.literal(symbol),
    currency: z.string().min(1),
    exchange: z.string(),
    type: z.string().min(1),
    timezone: z.string().min(1),
    unadjusted: z.boolean(),
    retrievedAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
    observations: observationsSchema.min(1),
  });

/** Validates a history series for one symbol; throws on any violation. */
export function parseHistorySeries(symbol: string, value: unknown): HistorySeries {
  if (!isSymbol(symbol)) throw new Error(`Invalid symbol: ${symbol}`);
  const result = historySeriesSchema(symbol).safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new Error(
    `Invalid history response at ${issue.path.join(".") || "root"}: ${issue.message}`,
  );
}
