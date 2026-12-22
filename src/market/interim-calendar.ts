import { publicHolidaySessions } from "./rule-calendar.ts";
import type { TradingCalendar } from "./trading-calendar.ts";

// The JSE trades Monday to Friday except South African public holidays; 24 and 31 December are shortened sessions.
// Not yet in the holiday data: 2026 local election day,
// https://brokstock.co.za/news/trading-schedule-change-on-election-day/
export const interimCalendar: TradingCalendar = {
  name: "JSE",
  timezone: "Africa/Johannesburg",
  isSession: publicHolidaySessions({ country: "ZA", adHocClosures: ["2026-11-04"] }),
};
