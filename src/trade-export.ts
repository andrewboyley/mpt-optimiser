import Papa from "papaparse";
import { minorDigits } from "./fees/money.ts";
import type { TradeReviewRow } from "./trade-review.ts";

const plain = (amount: number, currency: string) => amount.toFixed(minorDigits(currency));

const line = (row: TradeReviewRow) =>
  `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`;

/**
 * One line per trade for a broker note: "Sell STX40 25329.67 XYZ". Rows arrive grouped by wallet;
 * with several wallets each group gets a "XYZ wallet" line and a blank line between groups.
 */
export const tradesText = (rows: TradeReviewRow[]): string => {
  const groups = new Map<string, TradeReviewRow[]>();
  for (const row of rows) groups.set(row.currency, [...(groups.get(row.currency) ?? []), row]);
  if (groups.size < 2) return rows.map(line).join("\n");
  return [...groups]
    .map(([currency, list]) => [`${currency} wallet`, ...list.map(line)].join("\n"))
    .join("\n\n");
};

export const tradesCsv = (rows: TradeReviewRow[]): string =>
  Papa.unparse(
    {
      fields: ["step", "side", "ticker", "currency", "amount", "estimated_fee"],
      data: rows.map((row) => [
        row.step,
        row.side,
        row.ticker,
        row.currency,
        row.grossAmount,
        row.estimatedFeeAmount,
      ]),
    },
    { newline: "\n" },
  ) + "\n";
