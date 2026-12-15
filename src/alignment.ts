import { JSE_CALENDAR_END, JSE_CALENDAR_START, JSE_SESSIONS } from "./jseCalendar.ts";
import { StaleHistoryError } from "./stale-history-error.ts";
import type { HistorySeries } from "./marketData.ts";

export type LookbackYears = 1 | 3;
export type AlignmentOptions = { todayInJohannesburg?: string; allowStale?: boolean };
export type AlignedHistory = {
  dates: string[];
  prices: Record<string, number[]>;
  returns: Record<string, number[]>;
  returnDates: string[];
  startDate: string;
  endDate: string;
  boundaryDate: string;
  stale: boolean;
};

const addYears = (date: string, years: number) => {
  const [year, month, day] = date.split("-").map(Number);
  const targetYear = year - years;
  const targetDay = Math.min(day, new Date(Date.UTC(targetYear, month, 0)).getUTCDate());
  return `${targetYear}-${String(month).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
};

const johannesburgToday = () => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")!.value}-${parts.find((part) => part.type === "month")!.value}-${parts.find((part) => part.type === "day")!.value}`;
};

export function alignHistory(
  seriesByAsset: Record<string, HistorySeries>,
  years: LookbackYears,
  { todayInJohannesburg = johannesburgToday(), allowStale = false }: AlignmentOptions = {},
): AlignedHistory {
  const assets = Object.keys(seriesByAsset);
  if (!assets.length || ![1, 3].includes(years))
    throw new Error("Choose a supported one- or three-year history window.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(todayInJohannesburg) ||
    new Date(`${todayInJohannesburg}T00:00:00Z`).toISOString().slice(0, 10) !== todayInJohannesburg
  )
    throw new Error("Invalid Johannesburg analysis date.");
  if (todayInJohannesburg > JSE_CALENDAR_END)
    throw new Error(`No confirmed JSE calendar is available after ${JSE_CALENDAR_END}.`);

  const expectedSessions = JSE_SESSIONS.filter((date) => date < todayInJohannesburg);
  const latestExpectedSession = expectedSessions.at(-1);
  if (!latestExpectedSession)
    throw new Error(`No confirmed JSE session calendar before ${todayInJohannesburg}.`);

  const observations = assets.map((asset) => {
    const series = seriesByAsset[asset];
    if (
      !series ||
      series.provider !== "yahoo" ||
      series.currency !== "ZAR" ||
      !["ZAc", "ZAR"].includes(series.sourceCurrency) ||
      series.timezone !== "Africa/Johannesburg" ||
      series.adjustment !== "adjusted-close"
    )
      throw new Error(`${asset} does not have supported adjusted ZAR history.`);
    const prices = new Map<string, number>();
    let previous = "";
    for (const row of series.observations) {
      if (
        !row ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
        new Date(`${row.date}T00:00:00Z`).toISOString().slice(0, 10) !== row.date ||
        row.date <= previous ||
        !Number.isFinite(row.close) ||
        row.close <= 0
      )
        throw new Error(`${asset} contains an invalid observation.`);
      previous = row.date;
      if (row.date < todayInJohannesburg) prices.set(row.date, row.close);
    }
    return prices;
  });

  const commonSessions = expectedSessions.filter((date) =>
    observations.every((prices) => prices.has(date)),
  );
  const endDate = commonSessions.at(-1);
  if (!endDate) throw new Error("The assets have no common completed JSE sessions.");
  const stale = endDate !== latestExpectedSession;
  if (stale && !allowStale)
    throw new StaleHistoryError(
      `Missing latest completed JSE session ${latestExpectedSession}; refresh or explicitly allow stale data.`,
    );

  const startDate = addYears(endDate, years);
  if (startDate < JSE_CALENDAR_START || endDate > JSE_CALENDAR_END)
    throw new Error(
      `The selected ${years}-year window is outside confirmed JSE calendar coverage (${JSE_CALENDAR_START} to ${JSE_CALENDAR_END}).`,
    );
  const boundaryDate = expectedSessions.filter((date) => date <= startDate).at(-1);
  if (!boundaryDate)
    throw new Error(
      `No confirmed prior JSE session is available for the ${startDate} window boundary.`,
    );
  const returnDates = expectedSessions.filter((date) => date > startDate && date <= endDate);
  const dates = [boundaryDate, ...returnDates];
  const expected = new Set<string>(dates);

  for (let index = 0; index < assets.length; index++) {
    const asset = assets[index];
    const prices = observations[index];
    const unexpected = [...prices.keys()].find(
      (date) => date >= boundaryDate && date <= endDate && !expected.has(date),
    );
    if (unexpected)
      throw new Error(
        `${asset} has a price on non-session date ${unexpected} inside the selected window.`,
      );
    const missing = dates.find((date) => !prices.has(date));
    if (missing)
      throw new Error(
        `${asset} is missing expected JSE session ${missing} inside the selected window.`,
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
  };
}
