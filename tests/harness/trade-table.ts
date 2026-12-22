import { mount } from "svelte";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "carbon-components-svelte/css/g10.css";
import "../../src/style.css";
import TradeReview from "../../src/components/TradeReview.svelte";
import { StandardFeeSchedule } from "../../src/fees/standard-fee-schedule.ts";
import { planTrades } from "../../src/trade-plan.ts";
import { buildTradeReview } from "../../src/trade-review.ts";

const fee = (ratePercent: number, minimumZar: number) => ({ ratePercent, minimumZar });
const schedule = (rate: number, min: number) =>
  new StandardFeeSchedule(fee(rate, min), fee(rate, min));
const params = new URLSearchParams(location.search);

// Hand-written case: ZAR wallet funds a USD buy by conversion, a JPY wallet buys in whole yen.
const plan = planTrades({
  homeCurrency: "ZAR",
  fxRates: { USD: 18.5, JPY: 0.12 },
  holdings: [
    { ticker: "AAA", value: 1000, currency: "ZAR" },
    { ticker: "BBB", value: 60, currency: "USD" },
    { ticker: "CCC", value: 0, currency: "JPY" },
    { ticker: "DDD", value: 0, currency: "USD" },
  ],
  targetWeights: { AAA: 0.4, BBB: 0.1, CCC: 0.3, DDD: 0.2 },
  wallets: [
    { currency: "ZAR", amount: 2500 },
    { currency: "JPY", amount: 10000 },
  ],
  feeSchedules: { ZAR: schedule(1, 5), USD: schedule(0.5, 1), JPY: schedule(0.1, 50) },
  allowConversion: params.get("conversion") !== "off",
  conversionFeePercent: 0.5,
});
(window as unknown as { plan: unknown }).plan = plan;
mount(TradeReview, {
  target: document.getElementById("app")!,
  props: { review: buildTradeReview(plan) },
});
