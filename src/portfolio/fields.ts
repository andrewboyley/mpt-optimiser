import type { Portfolio } from "../analysis.ts";
import { defaultMarket } from "../market/default.ts";
import type { Valid } from "./holdings.ts";
import { MAX_FEE_RATE_PERCENT, isAmount, isFeeRate } from "./rules.ts";

export type EditableField = "cashToInvest" | "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum";
/** What the browser reports for a number input: its text and whether it could not parse it. */
export type TypedValue = { text: string; badInput: boolean };

const LABELS: Record<EditableField, string> = {
  cashToInvest: "Cash to invest",
  buyFee: "Buy fee rate",
  buyMinimum: "Buy minimum fee",
  sellFee: "Sell fee rate",
  sellMinimum: "Sell minimum fee",
};
const UNCHANGED = "The previous saved value is unchanged.";
const isRate = (field: EditableField) => field === "buyFee" || field === "sellFee";

/** Applies one typed field edit using the same rules decode uses; an empty fee field clears it. */
export function editField(
  portfolio: Portfolio,
  field: EditableField,
  { text, badInput }: TypedValue,
): Valid<Portfolio> {
  const label = LABELS[field];
  if (text === "" && field !== "cashToInvest" && !badInput) {
    const { [field]: _cleared, ...rest } = portfolio;
    return { ok: true, value: rest };
  }
  const amount = Number(text);
  const valid = isRate(field) ? isFeeRate(amount) : isAmount(amount);
  if (text !== "" && !badInput && valid)
    return { ok: true, value: { ...portfolio, [field]: amount } };
  const inRange = Number.isFinite(amount) && amount >= 0 && text !== "" && !badInput;
  const limit = isRate(field)
    ? `${MAX_FEE_RATE_PERCENT}%`
    : `${defaultMarket.maxAmount.toLocaleString("en-US")} ${defaultMarket.currency}`;
  return {
    ok: false,
    message: inRange
      ? `${label} must be at most ${limit}. ${UNCHANGED} Enter a smaller value.`
      : `${label} must be a non-negative number. ${UNCHANGED}`,
  };
}
