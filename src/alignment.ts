import { addDays, isIsoDate } from "./market/dates.ts";
import type { HistoryObservation } from "./market/series-rule.ts";
import { StaleHistoryError } from "./stale-history-error.ts";

export type LookbackYears = 1 | 3;
export const MAX_GAP_DAYS = 10;
export const STALE_AFTER_DAYS = 4;

export type AlignmentOptions = {
  /** UTC date of the analysis; defaults to today in UTC. */
  today?: string;
  allowStale?: boolean;
};
export type AlignedHistory = {
  dates: string[];
  prices: Record<string, number[]>;
  returns: Record<string, number[]>;
  returnDates: string[];
  startDate: string;
  endDate: string;
  boundaryDate: string;
  stale: boolean;
  /** Common return observations divided by window years. */
  periodsPerYear: number;
};

const addYears = (date: string, years: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const targetYear = year - years;
  const targetDay = Math.min(day, new Date(Date.UTC(targetYear, month, 0)).getUTCDate());
  return `${targetYear}-${String(month).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
};
const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

export function alignHistory(
  seriesByAsset: Record<string, { observations: HistoryObservation[] }>,
  years: LookbackYears,
  { today = new Date().toISOString().slice(0, 10), allowStale = false }: AlignmentOptions = {},
): AlignedHistory {
  const assets = Object.keys(seriesByAsset);
  if (!assets.length || ![1, 3].includes(years))
    throw new Error("Choose a supported one- or three-year history window.");
  if (!isIsoDate(today)) throw new Error("Invalid analysis date.");

  // The day in progress is never a completed price.
  const prices = assets.map(
    (asset) =>
      new Map(
        seriesByAsset[asset].observations
          .filter((row) => row.date < today)
          .map((row) => [row.date, row.close]),
      ),
  );
  const common = [...(prices[0]?.keys() ?? [])].filter((date) => prices.every((p) => p.has(date)));
  const endDate = common.at(-1);
  if (!endDate) throw new Error("The assets have no common price dates.");
  const stale = daysBetween(endDate, today) > STALE_AFTER_DAYS;
  if (stale && !allowStale)
    throw new StaleHistoryError(
      `The latest common price date is ${endDate}, more than ${STALE_AFTER_DAYS} days before ${today}; refresh or explicitly allow stale data.`,
    );

  const startDate = addYears(endDate, years);
  const boundaryDate = common.filter((date) => date <= startDate).at(-1);
  if (!boundaryDate)
    throw new Error(
      `No common price on or before the ${startDate} window start; the history is too short. Try a shorter analysis window.`,
    );
  const dates = common.filter((date) => date >= boundaryDate);

  assets.forEach((asset, index) => {
    const own = [...prices[index].keys()].filter((date) => date >= boundaryDate && date <= endDate);
    for (let i = 1; i < own.length; i++)
      if (daysBetween(own[i - 1], own[i]) > MAX_GAP_DAYS)
        throw new Error(
          `${asset} has no prices between ${own[i - 1]} and ${own[i]}, a gap of more than ${MAX_GAP_DAYS} days.`,
        );
  });

  const alignedPrices = Object.fromEntries(
    assets.map((asset, index) => [asset, dates.map((date) => prices[index].get(date)!)]),
  );
  const returns = Object.fromEntries(
    assets.map((asset) => [
      asset,
      alignedPrices[asset].slice(1).map((price, i) => price / alignedPrices[asset][i] - 1),
    ]),
  );
  const returnDates = dates.slice(1);
  return {
    dates,
    prices: alignedPrices,
    returns,
    returnDates,
    startDate,
    endDate,
    boundaryDate,
    stale,
    periodsPerYear: returnDates.length / years,
  };
}
