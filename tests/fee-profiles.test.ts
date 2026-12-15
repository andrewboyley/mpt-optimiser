import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { reviewAllocation } from "../src/allocation-review.ts";
import { EasyEquitiesFeeSchedule } from "../src/fees/easyequities-fee-schedule.ts";
import { validateEasyEquitiesTariff } from "../src/fees/easyequities-tariff.ts";
import { chooseFeeSchedule, pricingBlockers, selectedProfile } from "../src/fees/fee-profile.ts";
import { FeeUnavailableError, type FeeSchedule } from "../src/fees/fee-schedule.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import { planTrades } from "../src/trade-plan.ts";

const snapshot = JSON.parse(
  readFileSync(new URL("../src/fees/easyequities-tariff.json", import.meta.url), "utf8"),
);
const tariff = validateEasyEquitiesTariff(snapshot);
assert.ok(tariff.ok);
const eligible = { wallet: "ZAR" as const, confirmedEtfs: ["ETF1", "ETF2"] };
const easy = new EasyEquitiesFeeSchedule(tariff, eligible);
const quoteOf = (schedule: FeeSchedule, grossCents: number, side: "buy" | "sell" = "buy") =>
  schedule.quote({ side, ticker: "ETF1", currency: "ZAR", grossCents });
const feeOf = (schedule: FeeSchedule, grossCents: number, side: "buy" | "sell" = "buy") => {
  const quote = quoteOf(schedule, grossCents, side);
  assert.equal(quote.status, "quoted");
  return quote.status === "quoted" ? quote.feeCents : NaN;
};

test("EasyEquities components match the synthetic worked examples", () => {
  assert.equal(feeOf(easy, 100_000), 379); // R1,000 -> R3.79
  assert.equal(feeOf(easy, 100_000, "sell"), 379);
  assert.equal(feeOf(easy, 390), 2); // R3.90: R0.01 brokerage minimum, VAT and levies -> R0.02
  assert.equal(feeOf(easy, 0), 0);
});

test("the brokerage minimum applies per order, not per portfolio", () => {
  // The 1c brokerage minimum is the floor until 0.25% reaches 1.5c.
  assert.equal(feeOf(easy, 1), 1);
  assert.equal(feeOf(easy, 200), 1);
  assert.equal(feeOf(easy, 600), 3); // brokerage 1.5c rounds to 2c, plus levies and VAT
  const plan = planTrades({
    holdings: { ETF1: 0.5, ETF2: 0.5 },
    targetWeights: { ETF1: 0.5, ETF2: 0.5 },
    cashToInvest: 10,
    feeSchedule: easy,
  });
  assert.equal(plan.trades.length, 2);
  assert.ok(plan.trades.every((trade) => trade.estimatedFeeZar >= 0.01));
});

test("buy cost never decreases as the order grows, across rounding and tariff boundaries", () => {
  const schedules: FeeSchedule[] = [
    easy,
    new StandardFeeSchedule(
      { ratePercent: 0.25, minimumZar: 0.01 },
      { ratePercent: 0.25, minimumZar: 0.01 },
    ),
    new StandardFeeSchedule(
      { ratePercent: 1.5, minimumZar: 5 },
      { ratePercent: 0.1, minimumZar: 1 },
    ),
  ];
  for (const schedule of schedules) {
    let previous = 0;
    for (let gross = 0; gross <= 60_000; gross++) {
      const total = gross + feeOf(schedule, gross);
      assert.ok(total >= previous, `${gross}: total fell from ${previous} to ${total}`);
      previous = total;
    }
  }
});

test("quotes are deterministic and exact at a half-cent tie", () => {
  assert.deepEqual(quoteOf(easy, 123_457), quoteOf(easy, 123_457));
  // 100_000c: 379.2815c rounds down; a gross giving exactly .5 rounds up and stays monotone.
  const fees = [0, 1, 2, 3].map((offset) => feeOf(easy, 142_000 + offset));
  assert.deepEqual(
    fees,
    [...fees].sort((a, b) => a - b),
  );
});

test("unsupported inputs return a reason instead of a zero charge", () => {
  const cases = [
    new EasyEquitiesFeeSchedule(tariff, { confirmedEtfs: ["ETF1"] }), // no wallet
    new EasyEquitiesFeeSchedule(tariff, { wallet: "ZAR", confirmedEtfs: [] }), // unconfirmed
  ];
  for (const schedule of cases) {
    const quote = quoteOf(schedule, 100_000);
    assert.equal(quote.status, "unavailable");
  }
  assert.equal(
    easy.quote({ side: "buy", ticker: "ETF1", currency: "USD" as "ZAR", grossCents: 1 }).status,
    "unavailable",
  );
  assert.deepEqual(pricingBlockers(easy, ["ETF1", "SHARE"]).length, 1);
  assert.throws(
    () =>
      planTrades({
        holdings: { SHARE: 100 },
        targetWeights: { SHARE: 0, ETF1: 1 },
        cashToInvest: 0,
        feeSchedule: easy,
      }),
    FeeUnavailableError,
  );
});

test("tariff validation fails closed on any invalid field", () => {
  const broken: [string, (copy: any) => void][] = [
    ["schema", (t) => (t.schemaVersion = 2)],
    ["version", (t) => delete t.version],
    ["source", (t) => (t.source.url = "http://example.test")],
    ["date", (t) => (t.documentDate = "2026-02-30")],
    ["review before document", (t) => (t.reviewedOn = "2026-01-01")],
    ["effective", (t) => (t.effectiveDate = "soon")],
    ["wallet", (t) => (t.wallets = ["USD"])],
    ["rate type", (t) => (t.rates.vatPercent = 15)],
    ["rate negative", (t) => (t.rates.brokeragePercent = "-1")],
    ["rate over 100", (t) => (t.rates.settlementPercent = "100.1")],
    ["rate missing", (t) => delete t.rates.investorProtectionPercent],
    ["minimum", (t) => (t.rates.brokerageMinimumZar = "0.001")],
    ["rounding", (t) => (t.roundingAssumption = " ")],
    ["exclusions", (t) => (t.exclusions = [])],
  ];
  for (const [label, mutate] of broken) {
    const copy = structuredClone(snapshot);
    mutate(copy);
    assert.equal(validateEasyEquitiesTariff(copy).ok, false, label);
  }
  assert.equal(validateEasyEquitiesTariff(null).ok, false);
  const good = validateEasyEquitiesTariff({ ...snapshot, effectiveDate: "2026-03-01" });
  assert.equal(good.ok && good.tariff.effectiveDate, "2026-03-01");
});

test("an invalid tariff blocks pricing and never falls back to Standard", () => {
  const invalid = validateEasyEquitiesTariff({});
  const choice = chooseFeeSchedule({ feeProfile: "easyequities", buyFee: 0 }, invalid);
  assert.equal(choice.ok, false);
  assert.equal(!choice.ok && choice.canSwitchToStandard, true);
  const direct = new EasyEquitiesFeeSchedule(invalid, eligible);
  assert.equal(quoteOf(direct, 100).status, "unavailable");
});

test("legacy records load as Standard and keep their fee settings", () => {
  const legacy = { buyFee: 0.25, buyMinimum: 1, sellFee: 0.3, sellMinimum: 2 };
  assert.equal(selectedProfile(legacy), "standard");
  const standard = chooseFeeSchedule(legacy, tariff);
  assert.ok(standard.ok);
  assert.equal(feeOf(standard.ok ? standard.schedule : easy, 100_000), 250);
  const switched = { ...legacy, feeProfile: "easyequities" as const };
  assert.equal(selectedProfile({ ...switched, feeProfile: "standard" }), "standard");
  assert.equal(switched.buyFee, 0.25);
  assert.equal(chooseFeeSchedule({ buyFee: 1 }, tariff).ok, false);
});

test("target weights are unchanged by profile; fees and funding follow the schedule", () => {
  const input = {
    holdings: { ETF1: 700, ETF2: 300 },
    targetWeights: { ETF1: 0.4, ETF2: 0.6 },
    cashToInvest: 50,
  };
  const standard = planTrades({
    ...input,
    feeSchedule: new StandardFeeSchedule(
      { ratePercent: 1, minimumZar: 5 },
      { ratePercent: 1, minimumZar: 5 },
    ),
  });
  const estimate = planTrades({ ...input, feeSchedule: easy });
  assert.deepEqual(standard.targetValuesZar, estimate.targetValuesZar);
  assert.notEqual(standard.totalFeesZar, estimate.totalFeesZar);
  for (const plan of [standard, estimate]) {
    const net = plan.trades.reduce((sum, trade) => sum + trade.cashImpactZar, 0);
    assert.ok(Math.abs(plan.cashToInvestZar + net - plan.residualCashZar) < 1e-9);
    assert.ok(plan.residualCashZar >= 0);
  }
});

test("allocation review separates the cash-free current basis from projected weights", () => {
  const plan = planTrades({
    holdings: { ETF1: 80, ETF2: 20 },
    targetWeights: { ETF1: 0.5, ETF2: 0.5 },
    cashToInvest: 0,
    feeSchedule: easy,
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
