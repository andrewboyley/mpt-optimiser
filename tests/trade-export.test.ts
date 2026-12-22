import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tradesCsv, tradesText } from "../src/trade-export.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

const row = (
  side: "buy" | "sell",
  ticker: string,
  currency: string,
  grossAmount: number,
  fee: number,
): TradeReviewRow => ({
  id: `${side}-${ticker}`,
  ticker,
  currency,
  side,
  sideLabel: side === "buy" ? "Buy" : "Sell",
  grossAmount,
  estimatedFeeAmount: fee,
  cashImpactAmount: 0,
  fundedBySalesAmount: 0,
});
const rows = [row("buy", "GLD", "USD", 54, 1), row("sell", "STX40", "ZAR", 25329.67, 63.32)];
test("copy text lists sells, then buys, each with its currency", () => {
  assert.equal(tradesText(rows), "Sell STX40 25329.67 ZAR\nBuy GLD 54.00 USD");
  assert.equal(tradesText([]), "");
  assert.equal(tradesText([row("buy", "NKY", "JPY", 5000, 5)]), "Buy NKY 5000 JPY");
});

test("csv has a header, currencies, plain numbers and a trailing newline", () => {
  assert.equal(
    tradesCsv(rows),
    "side,ticker,currency,amount,estimated_fee\n" +
      "sell,STX40,ZAR,25329.67,63.32\n" +
      "buy,GLD,USD,54,1\n",
  );
});
