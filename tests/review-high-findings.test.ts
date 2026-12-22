import { test } from "node:test";
import { strict as assert } from "node:assert";
import { runAnalysis } from "../src/analysis.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import { account, portfolioOf } from "./fixtures/accounts.ts";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";

const fees = (rate: number, min: number) =>
  new StandardFeeSchedule({ ratePercent: rate, minimum: min }, { ratePercent: rate, minimum: min });

test("a huge fee minimum yields a failure outcome, not a rejection", async () => {
  const outcome = await runAnalysis(
    {
      portfolio: portfolioOf([
        account("ZAR", [{ ticker: "AAA", value: 1000 }], {
          amount: 100,
          fees: { buyFee: 0.25, buyMinimum: 1e17, sellFee: 0.25, sellMinimum: 1 },
        }),
      ]),
      lookbackYears: 1,
      refresh: false,
      allowStale: false,
    },
    async () => {
      throw new Error("history must not be requested");
    },
    new AbortController().signal,
  );
  assert.equal(outcome.kind, "failure");
});

test("near-balanced holdings with a R5 minimum fee still produce a plan", () => {
  const plan = planTrades({
    holdings: { AAA: 503, BBB: 497 },
    targetWeights: { AAA: 0.5, BBB: 0.5 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: fees(0.25, 5),
  });
  assert.ok(plan.residualCashAmount >= 0);
});

test("no sell is recommended when its fee is not below its value", () => {
  const plan = planTrades({
    holdings: { AAA: 0.02, BBB: 0 },
    targetWeights: { AAA: 0, BBB: 1 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: fees(0, 0.02),
  });
  assert.equal(plan.trades.filter((t) => t.side === "sell" && t.cashImpactAmount <= 0).length, 0);
});
