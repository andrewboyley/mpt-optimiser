import type { Valid } from "./holdings.ts";
import { findWallet } from "./holdings.ts";
import {
  AMOUNT_HINT,
  MAX_AMOUNT,
  MAX_FEE_RATE_PERCENT,
  isAmountIn,
  isFeeRate,
  parseDecimal,
} from "./rules.ts";
import { minorDigits } from "../fees/money.ts";
import type { Portfolio } from "./types.ts";

export type FeeField = "buyFee" | "buyMinimum" | "sellFee" | "sellMinimum";
export type EditableField = "walletAmount" | FeeField;
/** What the user typed into a text field. */
export type TypedValue = { text: string };

const LABELS: Record<EditableField, string> = {
  walletAmount: "Cash to invest",
  buyFee: "Buy fee rate",
  buyMinimum: "Buy minimum fee",
  sellFee: "Sell fee rate",
  sellMinimum: "Sell minimum fee",
};
const UNCHANGED = "The previous saved value is unchanged.";
const isRate = (field: EditableField) => field === "buyFee" || field === "sellFee";

/** Applies one typed edit to a wallet using the same rules decode uses; an empty fee field resets to 0. */
export function editField(
  portfolio: Portfolio,
  field: EditableField,
  { text }: TypedValue,
  walletId: string,
): Valid<Portfolio> {
  const label = LABELS[field];
  const wallet = findWallet(portfolio, walletId);
  if (!wallet) return { ok: false, message: `There is no such wallet. ${UNCHANGED}` };
  const { currency } = wallet;
  const set = (value: number): Valid<Portfolio> => ({
    ok: true,
    value: {
      ...portfolio,
      wallets: portfolio.wallets.map((w) =>
        w !== wallet
          ? w
          : field === "walletAmount"
            ? { ...w, amount: value }
            : { ...w, fees: { ...w.fees, [field]: value } },
      ),
    },
  });
  if (text.trim() === "" && field !== "walletAmount") return set(0);
  const amount = parseDecimal(text, isRate(field) ? 4 : minorDigits(currency));
  if (amount !== undefined && (isRate(field) ? isFeeRate(amount) : isAmountIn(amount, currency)))
    return set(amount);
  const limit = isRate(field)
    ? `${MAX_FEE_RATE_PERCENT}%`
    : `${MAX_AMOUNT.toLocaleString("en-US")} ${currency}`;
  return {
    ok: false,
    message:
      amount === undefined
        ? `${label} must be a non-negative number. ${AMOUNT_HINT} ${UNCHANGED}`
        : `${label} must be at most ${limit}. ${UNCHANGED} Enter a smaller value.`,
  };
}
