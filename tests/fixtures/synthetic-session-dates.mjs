import { JSE_SESSIONS } from "../../src/jseCalendar.ts";

// Model a feed missing the latest completed session on 2026-12-04.
export const syntheticSessionDates = JSE_SESSIONS.filter(
  (date) => date >= "2023-12-01" && date <= "2026-12-02",
);
