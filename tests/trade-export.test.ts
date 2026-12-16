import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tradesCsv, tradesText } from "../src/trade-export.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

const row = (
  side: "buy" | "sell",
  ticker: string,
  grossAmount: number,
  fee: number,
): TradeReviewRow => ({
  id: `${side}-${ticker}`,
  ticker,
  side,
  sideLabel: side === "buy" ? "Buy" : "Sell",
  grossAmount,
  estimatedFeeAmount: fee,
  cashImpactAmount: 0,
  fundedBySalesAmount: 0,
});
const rows = [row("sell", "STX40", 25329.67, 63.32), row("buy", "GLD", 1000, 2.5)];

test("copy text is one line per trade with side, ticker and amount", () => {
  assert.equal(tradesText(rows, "XTS"), "Sell STX40 25329.67 XTS\nBuy GLD 1000.00 XTS");
  assert.equal(tradesText([], "XTS"), "");
});

test("csv has a header, ungrouped numbers and a trailing newline", () => {
  assert.equal(
    tradesCsv(rows),
    "side,ticker,amount,estimated_fee\nsell,STX40,25329.67,63.32\nbuy,GLD,1000,2.5\n",
  );
});
