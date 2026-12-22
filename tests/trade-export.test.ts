import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tradesCsv, tradesText } from "../src/trade-export.ts";
import type { Conversion } from "../src/trade-plan.ts";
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
const conversions: Conversion[] = [
  {
    kind: "convert",
    from: "ZAR",
    to: "USD",
    fromAmount: 1000,
    toAmount: 54.05,
    rate: 18.5,
    fee: 5,
  },
];

test("copy text lists sells, conversions, then buys, each with its currency", () => {
  assert.equal(
    tradesText(rows, conversions),
    "Sell STX40 25329.67 ZAR\nConvert 1000.00 ZAR to 54.05 USD at 18.5, fee 5.00 ZAR\nBuy GLD 54.00 USD",
  );
  assert.equal(tradesText([]), "");
  assert.equal(tradesText([row("buy", "NKY", "JPY", 5000, 5)]), "Buy NKY 5000 JPY");
});

test("csv has a header, currencies, conversion rows, plain numbers and a trailing newline", () => {
  assert.equal(
    tradesCsv(rows, conversions),
    "side,ticker,currency,amount,estimated_fee,to_currency,to_amount,rate\n" +
      "sell,STX40,ZAR,25329.67,63.32,,,\n" +
      "convert,,ZAR,1000,5,USD,54.05,18.5\n" +
      "buy,GLD,USD,54,1,,,\n",
  );
});
