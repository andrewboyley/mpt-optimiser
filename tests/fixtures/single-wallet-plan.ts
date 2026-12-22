import { planByCurrency as planTrades } from "./currency-wallets.ts";
import type { FeeSchedule } from "../../src/fees/fee-schedule.ts";

/** One-currency plan for tests that predate wallets: values in `XTS`, one wallet. */
export const planSingle = (input: {
  holdings: Record<string, number>;
  targetWeights: Record<string, number>;
  cashToInvest: number;
  feeSchedule: FeeSchedule;
}) =>
  planTrades({
    holdings: [
      ...new Set([...Object.keys(input.holdings), ...Object.keys(input.targetWeights)]),
    ].map((ticker) => ({ ticker, value: input.holdings[ticker] ?? 0, currency: "XTS" })),
    targetWeights: input.targetWeights,
    wallets: [{ currency: "XTS", amount: input.cashToInvest }],
    feeSchedules: { XTS: input.feeSchedule },
    fxRates: {},
    homeCurrency: "XTS",
  });
