import Papa from "papaparse";
import { minorDigits } from "./fees/money.ts";
import type { TradeReviewRow } from "./trade-review.ts";

const plain = (amount: number, currency: string) => amount.toFixed(minorDigits(currency));

/** One line per trade for a broker note: "Sell STX40 25329.67 XTS". */
export const tradesText = (rows: TradeReviewRow[]): string =>
  [
    ...rows
      .filter((row) => row.side === "sell")
      .map(
        (row) =>
          `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`,
      ),
    ...rows
      .filter((row) => row.side === "buy")
      .map(
        (row) =>
          `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`,
      ),
  ].join("\n");

export const tradesCsv = (rows: TradeReviewRow[]): string =>
  Papa.unparse(
    {
      fields: ["side", "ticker", "currency", "amount", "estimated_fee"],
      data: [
        ...rows
          .filter((row) => row.side === "sell")
          .map((row) => [
            row.side,
            row.ticker,
            row.currency,
            row.grossAmount,
            row.estimatedFeeAmount,
          ]),
        ...rows
          .filter((row) => row.side === "buy")
          .map((row) => [
            row.side,
            row.ticker,
            row.currency,
            row.grossAmount,
            row.estimatedFeeAmount,
          ]),
      ],
    },
    { newline: "\n" },
  ) + "\n";
