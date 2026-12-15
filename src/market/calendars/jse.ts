import { JSE_CALENDAR_END, JSE_CALENDAR_START, JSE_SESSIONS } from "../../jseCalendar.ts";
import type { TradingCalendar } from "../trading-calendar.ts";

export const jseCalendar: TradingCalendar = {
  name: "JSE",
  timezone: "Africa/Johannesburg",
  coverage: { start: JSE_CALENDAR_START, end: JSE_CALENDAR_END },
  sessions: JSE_SESSIONS,
};
