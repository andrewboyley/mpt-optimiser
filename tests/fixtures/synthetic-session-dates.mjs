import { interimCalendar } from "../../src/market/interim-calendar.ts";
import { sessionsBetween } from "../../src/market/sessions.ts";

// Model a feed missing the latest completed session on 2026-12-04.
export const syntheticSessionDates = sessionsBetween(
  interimCalendar,
  "2023-12-01",
  "2026-12-02",
);
