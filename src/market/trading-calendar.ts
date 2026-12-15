/** Seam between alignment and an exchange: the expected sessions and the range they are confirmed for. */
export type TradingCalendar = {
  name: string;
  timezone: string;
  coverage: { start: string; end: string };
  /** Ascending exchange-local session dates (YYYY-MM-DD). */
  sessions: readonly string[];
};
