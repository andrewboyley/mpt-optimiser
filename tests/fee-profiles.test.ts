import { test } from "node:test";
import { strict as assert } from "node:assert";
import { reviewAllocation } from "../src/allocation-review.ts";
import { checkPricing } from "../src/fees/fee-profile.ts";
import { type FeeSchedule } from "../src/fees/fee-schedule.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import { decodePortfolio } from "../src/portfolio/index.ts";
import { planSingle as planTrades } from "./fixtures/single-wallet-plan.ts";

const standard = new StandardFeeSchedule(
  { ratePercent: 1, minimum: 5 },
  { ratePercent: 1, minimum: 5 },
);
const feeOf = (schedule: FeeSchedule, grossCents: number) => {
  const quote = schedule.quote({
    side: "buy",
    ticker: "ETF1",
    currency: "ZAR",
    grossCents,
  });
  assert.equal(quote.status, "quoted");
  return quote.status === "quoted" ? quote.feeCents : NaN;
};

test("Standard is the only profile and prices from the user's own rates", () => {
  const settings = {
    buyFee: 0.25,
    buyMinimum: 1,
    sellFee: 0.3,
    sellMinimum: 2,
  };
  const check = checkPricing(settings, ["ETF1"], "ZAR");
  assert.ok(check.ok);
  assert.equal(feeOf(check.ok ? check.schedule : standard, 100_000), 250);
  const free = checkPricing(
    { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 },
    ["ETF1"],
    "ZAR",
  );
  assert.ok(free.ok);
  assert.equal(feeOf(free.ok ? free.schedule : standard, 100_000), 0);
});

test("legacy records with feeProfile/easyEquities load; those fields are ignored", () => {
  const legacy = {
    holdings: [{ ticker: "ETF1", value: 100 }],
    feeProfile: "easyequities",
    buyFee: 0.25,
    buyMinimum: 1,
    sellFee: 0.3,
    sellMinimum: 2,
    easyEquities: { wallet: "TFSA", confirmedEtfs: ["ETF1"] },
  };
  const decoded = decodePortfolio(legacy);
  assert.ok(decoded.ok);
  if (!decoded.ok) return;
  assert.equal("feeProfile" in decoded.value, false);
  assert.equal("easyEquities" in decoded.value, false);
  assert.equal(decoded.value.wallets[0].fees.buyFee, 0.25);
  assert.equal(decoded.value.wallets[0].fees.sellMinimum, 2);
  assert.ok(checkPricing(decoded.value.wallets[0].fees, ["ETF1"], "ZAR").ok);
});

test("a plan keeps cash conservation under Standard fees", () => {
  const input = {
    holdings: { ETF1: 700, ETF2: 300 },
    targetWeights: { ETF1: 0.4, ETF2: 0.6 },
    currency: "ZAR",
    cashToInvest: 50,
  };
  const plan = planTrades({ ...input, feeSchedule: standard });
  const net = plan.trades.reduce((sum, trade) => sum + trade.cashImpactAmount, 0);
  assert.ok(Math.abs(plan.cashToInvestAmount + net - plan.residualCashAmount) < 1e-9);
  assert.ok(plan.residualCashAmount >= 0);
});

test("allocation review separates the cash-free current basis from projected weights", () => {
  const plan = planTrades({
    holdings: { ETF1: 80, ETF2: 20 },
    targetWeights: { ETF1: 0.5, ETF2: 0.5 },
    currency: "ZAR",
    cashToInvest: 0,
    feeSchedule: standard,
  });
  const review = reviewAllocation({ ETF1: 80, ETF2: 20 }, { ETF1: 0.5, ETF2: 0.5 }, plan);
  const [one, two] = review.rows;
  assert.equal(one.currentWeight, 0.8);
  assert.equal(two.currentWeight, 0.2);
  assert.ok(
    Math.abs(one.projectedWeight + two.projectedWeight + review.projectedCashWeight - 1) < 1e-9,
  );
  assert.ok(Math.abs(one.gap - (0.5 - one.projectedWeight)) < 1e-12);
  assert.ok(review.projectedCashWeight >= 0);
});
