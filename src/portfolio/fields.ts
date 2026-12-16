import type { Portfolio } from "../analysis.ts";
import { defaultMarket } from "../market/default.ts";
import type { Valid } from "./holdings.ts";
import { AMOUNT_HINT, MAX_FEE_RATE_PERCENT, isAmount, isFeeRate, parseDecimal } from "./rules.ts";

export type EditableField = "cashToInvest" | "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum";
/** What the user typed into a text field. */
export type TypedValue = { text: string };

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
  { text }: TypedValue,
): Valid<Portfolio> {
  const label = LABELS[field];
  if (text.trim() === "" && field !== "cashToInvest") {
    const { [field]: _cleared, ...rest } = portfolio;
    return { ok: true, value: rest };
  }
  const amount = parseDecimal(text, isRate(field) ? 4 : 2);
  if (amount !== undefined && (isRate(field) ? isFeeRate(amount) : isAmount(amount)))
    return { ok: true, value: { ...portfolio, [field]: amount } };
  const limit = isRate(field)
    ? `${MAX_FEE_RATE_PERCENT}%`
    : `${defaultMarket.maxAmount.toLocaleString("en-US")} ${defaultMarket.currency}`;
  return {
    ok: false,
    message:
      amount === undefined
        ? `${label} must be a non-negative number. ${AMOUNT_HINT} ${UNCHANGED}`
        : `${label} must be at most ${limit}. ${UNCHANGED} Enter a smaller value.`,
  };
}
