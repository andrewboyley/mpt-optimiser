import { addDays } from "./dates.ts";
import type { TradingCalendar } from "./trading-calendar.ts";

/** Ascending sessions in the inclusive range [from, to]. */
export function sessionsBetween(calendar: TradingCalendar, from: string, to: string): string[] {
  const sessions: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1))
    if (calendar.isSession(date)) sessions.push(date);
  return sessions;
}
