import type { TradingCalendar } from "../../../src/market/trading-calendar.ts";

// Offline second calendar: a different zone, a short Monday–Thursday week and its own holiday.
export const fixtureCalendar: TradingCalendar = {
  name: "FIXTURE",
  timezone: "Pacific/Auckland",
  isSession: (date) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day >= 1 && day <= 4 && date.slice(5) !== "06-03";
  },
};
