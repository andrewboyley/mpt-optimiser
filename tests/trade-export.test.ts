import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tradesCsv, tradesText } from "../src/trade-export.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

const row = (
  step: number,
  side: "buy" | "sell",
  ticker: string,
  currency: string,
  grossAmount: number,
  fee: number,
): TradeReviewRow => ({
  id: `${side}-${ticker}`,
  step,
  ticker,
  currency,
  side,
  sideLabel: side === "buy" ? "Buy" : "Sell",
  grossAmount,
  estimatedFeeAmount: fee,
  cashImpactAmount: 0,
  fundedBySalesAmount: 0,
});
const rows = [
  row(1, "buy", "GLD", "USD", 54, 1),
  row(2, "sell", "GLDX", "USD", 4, 1),
  row(1, "sell", "STX40", "ZAR", 25329.67, 63.32),
];
test("copy text groups trades by wallet, each in step order with its currency", () => {
  assert.equal(
    tradesText(rows),
    "USD wallet\nBuy GLD 54.00 USD\nSell GLDX 4.00 USD\n\nZAR wallet\nSell STX40 25329.67 ZAR",
  );
  assert.equal(tradesText([]), "");
  assert.equal(tradesText([row(1, "buy", "NKY", "JPY", 5000, 5)]), "Buy NKY 5000 JPY");
});

test("csv rows are grouped by wallet with steps restarting, a currency column and plain numbers", () => {
  assert.equal(
    tradesCsv(rows),
    "step,side,ticker,currency,amount,estimated_fee\n" +
      "1,buy,GLD,USD,54,1\n" +
      "2,sell,GLDX,USD,4,1\n" +
      "1,sell,STX40,ZAR,25329.67,63.32\n",
  );
});
