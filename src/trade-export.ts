import Papa from "papaparse";
import { minorDigits } from "./fees/money.ts";
import { walletLabel } from "./format.ts";
import type { TradeReviewRow } from "./trade-review.ts";

const plain = (amount: number, currency: string) => amount.toFixed(minorDigits(currency));

const line = (row: TradeReviewRow) =>
  `${row.sideLabel} ${row.ticker} ${plain(row.grossAmount, row.currency)} ${row.currency}`;

/**
 * One line per trade for a broker note: "Sell STX40 25329.67 XYZ". Rows arrive grouped by wallet;
 * with several wallets (`walletCount`, or groups) each group gets a "Name wallet (XYZ)" line and a blank line between groups.
 */
export const tradesText = (rows: TradeReviewRow[], walletCount = 0): string => {
  const groups = new Map<string, TradeReviewRow[]>();
  for (const row of rows) groups.set(row.walletId, [...(groups.get(row.walletId) ?? []), row]);
  if (Math.max(groups.size, walletCount) < 2) return rows.map(line).join("\n");
  return [...groups.values()]
    .map((list) =>
      [walletLabel(list[0].walletName, list[0].currency), ...list.map(line)].join("\n"),
    )
    .join("\n\n");
};

export const tradesCsv = (rows: TradeReviewRow[]): string =>
  Papa.unparse(
    {
      fields: ["step", "wallet", "side", "ticker", "currency", "amount", "estimated_fee"],
      data: rows.map((row) => [
        row.step,
        row.walletName,
        row.side,
        row.ticker,
        row.currency,
        row.grossAmount,
        row.estimatedFeeAmount,
      ]),
    },
    // OWASP CSV injection: a wallet name is user text, so a leading = + - @ tab CR or LF is quoted.
    { newline: "\n", escapeFormulae: /^[=+\-@\t\r\n][\s\S]*$/ },
  ) + "\n";
