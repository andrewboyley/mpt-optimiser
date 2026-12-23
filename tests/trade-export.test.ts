import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tradesCsv, tradesText } from "../src/trade-export.ts";
import type { TradeReviewRow } from "../src/trade-review.ts";

const row = (
  step: number,
  wallet: string,
  side: "buy" | "sell",
  ticker: string,
  currency: string,
  grossAmount: number,
  fee: number,
): TradeReviewRow => ({
  id: `${wallet}-${side}-${ticker}`,
  walletId: `id-${wallet}`,
  walletName: wallet,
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
  row(1, "US", "buy", "GLD", "USD", 54, 1),
  row(2, "US", "sell", "GLDX", "USD", 4, 1),
  row(1, "TFSA", "sell", "STX40", "ZAR", 25329.67, 63.32),
  row(1, "Main", "buy", "NPN", "ZAR", 10, 0),
];
test("copy text groups trades by wallet name, each in step order with its currency", () => {
  assert.equal(
    tradesText(rows),
    "US wallet (USD)\nBuy GLD 54.00 USD\nSell GLDX 4.00 USD\n\nTFSA wallet (ZAR)\nSell STX40 25329.67 ZAR\n\nMain wallet (ZAR)\nBuy NPN 10.00 ZAR",
  );
  assert.equal(tradesText([]), "");
  assert.equal(tradesText([row(1, "JPY", "buy", "NKY", "JPY", 5000, 5)]), "Buy NKY 5000 JPY");
});

test("csv rows are grouped by wallet with steps restarting, wallet and currency columns, plain numbers", () => {
  assert.equal(
    tradesCsv(rows),
    "step,wallet,side,ticker,currency,amount,estimated_fee\n" +
      "1,US,buy,GLD,USD,54,1\n" +
      "2,US,sell,GLDX,USD,4,1\n" +
      "1,TFSA,sell,STX40,ZAR,25329.67,63.32\n" +
      "1,Main,buy,NPN,ZAR,10,0\n",
  );
});

test("a single group among several wallets still names its wallet; one wallet in all stays bare", () => {
  const one = [row(1, "TFSA", "sell", "STX40", "ZAR", 25329.67, 63.32)];
  assert.equal(tradesText(one, 2), "TFSA wallet (ZAR)\nSell STX40 25329.67 ZAR");
  assert.equal(tradesText(one, 1), "Sell STX40 25329.67 ZAR");
});

test("a wallet named after its currency is not repeated in the group line", () => {
  assert.equal(
    tradesText([row(1, "ZAR", "sell", "STX40", "ZAR", 5, 0)], 2),
    "ZAR wallet\nSell STX40 5.00 ZAR",
  );
});
