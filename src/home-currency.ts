import type { HistoryObservation } from "./market/series-rule.ts";

type Dated = { observations: HistoryObservation[] };

/** Multiplies each price by the FX close of the same date; dates without a rate are dropped, never filled. */
export function convertToHome<T extends Dated>(prices: T, fx: Dated): T {
  const rates = new Map(fx.observations.map((row) => [row.date, row.close]));
  return {
    ...prices,
    observations: prices.observations.flatMap(({ date, close }) =>
      rates.has(date) ? [{ date, close: close * rates.get(date)! }] : [],
    ),
  };
}

/** Yahoo's pair symbol for converting `from` into `to`. */
export const fxPair = (from: string, to: string) => `${from}${to}=X`;
