import { defaultMarket } from "../../src/market/default.ts";
import { sessionsBetween } from "../../src/market/sessions.ts";

// Model a feed missing the latest completed session on 2026-12-04.
export const syntheticSessionDates = sessionsBetween(
  defaultMarket.calendar,
  "2023-12-01",
  "2026-12-02",
);
