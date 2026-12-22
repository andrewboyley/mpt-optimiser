import Papa from "papaparse";
import { minorDigits } from "./fees/money.ts";
import type { Conversion } from "./trade-plan.ts";
import type { TradeReviewRow } from "./trade-review.ts";

const plain = (amount: number, currency: string) => amount.toFixed(minorDigits(currency));

/** One line per trade or conversion for a broker note: "Sell STX40 25329.67 XTS". */
export const tradesText = (rows: TradeReviewRow[], conversions: Conversion[] = []): string =>
  [
    ...rows
      .filter((row) => row.side === "sell")
      .map(
        (row) =>
          `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`,
      ),
    ...conversions.map(
      (c) =>
        `Convert ${plain(c.fromAmount, c.from)} ${c.from} to ${plain(c.toAmount, c.to)} ${c.to} at ${c.rate}, fee ${plain(c.fee, c.from)} ${c.from}`,
    ),
    ...rows
      .filter((row) => row.side === "buy")
      .map(
        (row) =>
          `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`,
      ),
  ].join("\n");

export const tradesCsv = (rows: TradeReviewRow[], conversions: Conversion[] = []): string =>
  Papa.unparse(
    {
      fields: [
        "side",
        "ticker",
        "currency",
        "amount",
        "estimated_fee",
        "to_currency",
        "to_amount",
        "rate",
      ],
      data: [
        ...rows
          .filter((row) => row.side === "sell")
          .map((row) => [
            row.side,
            row.ticker,
            row.currency,
            row.grossAmount,
            row.estimatedFeeAmount,
            "",
            "",
            "",
          ]),
        ...conversions.map((c) => [
          "convert",
          "",
          c.from,
          c.fromAmount,
          c.fee,
          c.to,
          c.toAmount,
          c.rate,
        ]),
        ...rows
          .filter((row) => row.side === "buy")
          .map((row) => [
            row.side,
            row.ticker,
            row.currency,
            row.grossAmount,
            row.estimatedFeeAmount,
            "",
            "",
            "",
          ]),
      ],
    },
    { newline: "\n" },
  ) + "\n";
