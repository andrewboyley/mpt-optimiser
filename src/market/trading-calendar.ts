/** Seam between alignment and an exchange: which exchange-local dates (YYYY-MM-DD) are sessions. */
export type TradingCalendar = {
  name: string;
  timezone: string;
  /** Rule-derived and unbounded in time; an unannounced closure is corrected from price data. */
  isSession: (date: string) => boolean;
};
