import Holidays from "date-holidays";

// Holidays are whole days, so the library's time-zone conversion is unused; this avoids needing Temporal.
const utc = {
  toTimezone: (value: string) => new Date(`${value.replace(" ", "T")}Z`),
  fromTimezone: (date: Date) => ({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: 0,
    minute: 0,
    second: 0,
  }),
};

/** Session test for any date: not a weekend day and not a public holiday of `country` (ISO 3166-1). */
export function publicHolidaySessions({
  country,
  adHocClosures = [],
  weekendDays = [0, 6],
}: {
  country: string;
  /** Closures decreed after the library's rules (YYYY-MM-DD); later ones self-correct from price data. */
  adHocClosures?: readonly string[];
  weekendDays?: readonly number[];
}) {
  const holidays = new Holidays(country, { types: ["public"], timezoneAdapter: utc });
  const closed = new Set(adHocClosures);
  const byYear = new Map<string, Set<string>>();
  return (date: string) => {
    if (weekendDays.includes(new Date(`${date}T00:00:00Z`).getUTCDay()) || closed.has(date))
      return false;
    const year = date.slice(0, 4);
    if (!byYear.has(year))
      byYear.set(year, new Set(holidays.getHolidays(Number(year)).map((h) => h.date.slice(0, 10))));
    return !byYear.get(year)!.has(date);
  };
}
