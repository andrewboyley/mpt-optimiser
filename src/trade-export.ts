import Papa from "papaparse";
import type { TradeReviewRow } from "./trade-review.ts";

/** One line per trade for pasting into a broker note: "Sell STX40 25329.67 <currency>". */
export const tradesText = (rows: TradeReviewRow[], currency: string): string =>
  rows
    .map((row) => `${row.sideLabel} ${row.ticker} ${row.grossAmount.toFixed(2)} ${currency}`)
    .join("\n");

export const tradesCsv = (rows: TradeReviewRow[]): string =>
  Papa.unparse(
    {
      fields: ["side", "ticker", "amount", "estimated_fee"],
      data: rows.map((row) => [row.side, row.ticker, row.grossAmount, row.estimatedFeeAmount]),
    },
    { newline: "\n" },
  ) + "\n";
