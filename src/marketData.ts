export type HistoryObservation = { date: string; close: number };
export type HistorySeries = {
  provider: "yahoo";
  symbol: string;
  currency: "ZAR";
  sourceCurrency: "ZAc" | "ZAR";
  timezone: "Africa/Johannesburg";
  adjustment: "adjusted-close";
  retrievedAt: string;
  observations: HistoryObservation[];
};
