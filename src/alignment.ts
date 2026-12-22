import { addDays, isIsoDate, localDate } from "./market/dates.ts";
import type { TradingCalendar } from "./market/trading-calendar.ts";
import { parseHistorySeries, type HistorySeries } from "./market/series-rule.ts";
import { sessionsBetween } from "./market/sessions.ts";
import { StaleHistoryError } from "./stale-history-error.ts";

export type LookbackYears = 1 | 3;
export type AlignmentOptions = {
  /** Interim: the session calendar the history is aligned on, until alignment needs none. */
  calendar: TradingCalendar;
  /** Calendar-local date of the analysis; defaults to today in the calendar's time zone. */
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
  /** Provider dates inside the window that are not calendar sessions; left out of the returns. */
  ignoredDates: Record<string, string[]>;
  /** Rule-derived sessions with no price for any instrument; treated as exchange closures and dropped. */
  closedDates: string[];
};

const addYears = (date: string, years: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const targetYear = year - years;
  const targetDay = Math.min(day, new Date(Date.UTC(targetYear, month, 0)).getUTCDate());
  return `${targetYear}-${String(month).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
};

export function alignHistory(
  seriesByAsset: Record<string, HistorySeries>,
  years: LookbackYears,
  { calendar, today = localDate(calendar.timezone), allowStale = false }: AlignmentOptions,
): AlignedHistory {
  const { name, timezone } = calendar;
  const assets = Object.keys(seriesByAsset);
  if (!assets.length || ![1, 3].includes(years))
    throw new Error("Choose a supported one- or three-year history window.");
  if (!isIsoDate(today)) throw new Error(`Invalid ${timezone} analysis date.`);

  const observations = assets.map((asset) => {
    let series: HistorySeries;
    try {
      series = parseHistorySeries(asset, seriesByAsset[asset]);
    } catch (error) {
      throw new Error(`${asset} has unsupported history: ${(error as Error).message}`);
    }
    return new Map(
      series.observations.filter((row) => row.date < today).map((row) => [row.date, row.close]),
    );
  });

  const priced = observations.map((prices) => [...prices.keys()]);
  if (priced.some((dates) => !dates.length))
    throw new Error(`No ${name} prices exist before ${today}.`);
  const firstDay = priced.map((dates) => dates[0]).sort();
  const lastDay = priced.map((dates) => dates.at(-1)!).sort();
  const ruleSessions = sessionsBetween(calendar, firstDay[0], addDays(today, -1));
  // A session no instrument priced, once all have started and while any still trades afterwards, is a
  // closure the rules do not know yet. A lone instrument cannot tell a closure from a gap: it fails closed.
  const closedDates =
    assets.length > 1
      ? ruleSessions.filter(
          (date) =>
            date > firstDay.at(-1)! &&
            date < lastDay.at(-1)! &&
            observations.every((p) => !p.has(date)),
        )
      : [];
  const expectedSessions = ruleSessions.filter((date) => !closedDates.includes(date));
  const latestExpectedSession = expectedSessions.at(-1);
  if (!latestExpectedSession) throw new Error(`No ${name} session is expected before ${today}.`);

  const commonSessions = expectedSessions.filter((date) =>
    observations.every((prices) => prices.has(date)),
  );
  const endDate = commonSessions.at(-1);
  if (!endDate) throw new Error(`The assets have no common completed ${name} sessions.`);
  const stale = endDate !== latestExpectedSession;
  if (stale && !allowStale)
    throw new StaleHistoryError(
      `Missing latest completed ${name} session ${latestExpectedSession}; refresh or explicitly allow stale data.`,
    );

  const startDate = addYears(endDate, years);
  const boundaryDate = expectedSessions.filter((date) => date <= startDate).at(-1);
  if (!boundaryDate)
    throw new Error(
      `No ${name} session before the ${startDate} window boundary has price data; the history is too short. Try a shorter analysis window.`,
    );
  const returnDates = expectedSessions.filter((date) => date > startDate && date <= endDate);
  const dates = [boundaryDate, ...returnDates];
  const expected = new Set<string>(dates);
  const ignoredDates: Record<string, string[]> = {};

  for (let index = 0; index < assets.length; index++) {
    const asset = assets[index];
    const prices = observations[index];
    // The calendar decides which days are sessions, so a stray provider row cannot shift a return.
    const unexpected = [...prices.keys()].filter(
      (date) => date >= boundaryDate && date <= endDate && !expected.has(date),
    );
    if (unexpected.length) ignoredDates[asset] = unexpected;
    const missing = dates.find((date) => !prices.has(date));
    if (missing)
      throw new Error(
        `${asset} is missing expected ${name} session ${missing} inside the selected window.` +
          (assets.length === 1
            ? " A single instrument cannot show whether that day was an exchange closure or a data gap."
            : ""),
      );
  }

  const alignedPrices = Object.fromEntries(
    assets.map((asset, index) => [asset, dates.map((date) => observations[index].get(date)!)]),
  );
  const returns = Object.fromEntries(
    assets.map((asset) => [
      asset,
      alignedPrices[asset].slice(1).map((price, index) => price / alignedPrices[asset][index] - 1),
    ]),
  );
  return {
    dates,
    prices: alignedPrices,
    returns,
    returnDates,
    startDate,
    endDate,
    boundaryDate,
    stale,
    ignoredDates,
    closedDates,
  };
}
