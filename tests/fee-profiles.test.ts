import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { reviewAllocation } from "../src/allocation-review.ts";
import { EasyEquitiesFeeSchedule } from "../src/fees/easyequities-fee-schedule.ts";
import { validateEasyEquitiesTariff } from "../src/fees/easyequities-tariff.ts";
import {
  checkPricing,
  offersStandardSwitch,
  profileLabel,
  selectedProfile,
  showsStandardFeeFields,
} from "../src/fees/fee-profile.ts";
import { FeeUnavailableError, type FeeSchedule } from "../src/fees/fee-schedule.ts";
import { StandardFeeSchedule } from "../src/fees/standard-fee-schedule.ts";
import { decodePortfolio } from "../src/portfolio/index.ts";
import { planTrades } from "../src/trade-plan.ts";

const snapshot = JSON.parse(
  readFileSync(new URL("../src/fees/easyequities-tariff.json", import.meta.url), "utf8"),
);
const tariff = validateEasyEquitiesTariff(snapshot);
assert.ok(tariff.ok);
const wallet = { wallet: "ZAR" as const };
const easy = new EasyEquitiesFeeSchedule(tariff, wallet);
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
  assert.ok(plan.trades.every((trade) => trade.estimatedFeeAmount >= 0.01));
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
  assert.equal(quoteOf(new EasyEquitiesFeeSchedule(tariff, {}), 100_000).status, "unavailable");
  assert.equal(
    easy.quote({ side: "buy", ticker: "ETF1", currency: "USD" as "ZAR", grossCents: 1 }).status,
    "unavailable",
  );
  const noWallet = new EasyEquitiesFeeSchedule(tariff, {});
  assert.throws(
    () =>
      planTrades({
        holdings: { SHARE: 100 },
        targetWeights: { SHARE: 0, ETF1: 1 },
        cashToInvest: 0,
        feeSchedule: noWallet,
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
  const check = checkPricing({ feeProfile: "easyequities", buyFee: 0 }, invalid, ["ETF1"]);
  assert.ok(!check.ok);
  assert.equal(check.offerStandardSwitch, true);
  assert.match(check.message, /cannot price trades/);
  assert.equal(quoteOf(new EasyEquitiesFeeSchedule(invalid, wallet), 100).status, "unavailable");
});

test("legacy records load as Standard and keep their fee settings", () => {
  const legacy = { buyFee: 0.25, buyMinimum: 1, sellFee: 0.3, sellMinimum: 2 };
  assert.equal(selectedProfile(legacy), "standard");
  const standard = checkPricing(legacy, tariff, ["ETF1"]);
  assert.ok(standard.ok);
  assert.equal(feeOf(standard.ok ? standard.schedule : easy, 100_000), 250);
  assert.equal(checkPricing({ buyFee: 1 }, tariff, ["ETF1"]).ok, false);
});

test("legacy records with per-holding eligibility still load and the field is ignored", () => {
  const saved = {
    feeProfile: "easyequities",
    buyFee: 0.25,
    easyEquities: { wallet: "TFSA", confirmedEtfs: ["ETF1"] },
  };
  const decoded = decodePortfolio({ ...saved, holdings: [] });
  assert.ok(decoded.ok);
  assert.deepEqual(decoded.ok && decoded.value.easyEquities, { wallet: "TFSA" });
  assert.equal(decodePortfolio({ holdings: [], easyEquities: { wallet: "USD" } }).ok, false);
  assert.equal(decodePortfolio({ holdings: [], feeProfile: "other" }).ok, false);
  const check = checkPricing(saved, tariff, ["ETF1", "ANY"]);
  assert.ok(check.ok, "every holding is assumed to qualify");
});

test("the profile module answers fields, blockers, switch offer and label", () => {
  const standard = { buyFee: 1, buyMinimum: 1, sellFee: 1, sellMinimum: 1 };
  const easyProfile = { feeProfile: "easyequities" as const, ...standard };
  assert.equal(showsStandardFeeFields(standard), true);
  assert.equal(showsStandardFeeFields(easyProfile), false);

  const missing = checkPricing({}, tariff, ["ETF1"]);
  assert.ok(!missing.ok && !missing.offerStandardSwitch);
  assert.match(!missing.ok ? missing.message : "", /Enter your buy and sell fee rates/);

  const noWallet = checkPricing(easyProfile, tariff, ["ETF1", "ETF2"]);
  assert.ok(!noWallet.ok && noWallet.offerStandardSwitch);
  assert.equal(!noWallet.ok && noWallet.message.match(/Choose the single/g)?.length, 1);

  const priced = checkPricing({ ...easyProfile, easyEquities: { wallet: "ZAR" } }, tariff, [
    "ETF1",
  ]);
  assert.ok(priced.ok);

  const unavailable = new FeeUnavailableError(["x"]);
  assert.equal(offersStandardSwitch(easyProfile, unavailable), true);
  assert.equal(offersStandardSwitch(standard, unavailable), false);
  assert.equal(offersStandardSwitch(easyProfile, new Error("x")), false);

  assert.equal(profileLabel("standard", tariff), "Standard (your own rates)");
  assert.equal(
    profileLabel("easyequities", tariff),
    `EasyEquities estimate, tariff ${snapshot.version}`,
  );
  assert.match(profileLabel("easyequities", validateEasyEquitiesTariff({})), /unavailable/);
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
  assert.deepEqual(standard.targetValuesAmount, estimate.targetValuesAmount);
  assert.notEqual(standard.totalFeesAmount, estimate.totalFeesAmount);
  for (const plan of [standard, estimate]) {
    const net = plan.trades.reduce((sum, trade) => sum + trade.cashImpactAmount, 0);
    assert.ok(Math.abs(plan.cashToInvestAmount + net - plan.residualCashAmount) < 1e-9);
    assert.ok(plan.residualCashAmount >= 0);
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
