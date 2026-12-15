import { defaultMarket } from "../market/default.ts";

export const MAX_HOLDINGS = 500;
export const MAX_CSV_CHARS = 100_000;
/** A percentage fee rate cannot exceed the whole trade. */
export const MAX_FEE_RATE_PERCENT = 100;

/** The one rule for a money amount or a fee minimum: finite, never negative, within the market's cap. */
export const isAmount = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= defaultMarket.maxAmount;

export const isFeeRate = (value: unknown): value is number =>
  isAmount(value) && value <= MAX_FEE_RATE_PERCENT;

const PLAIN_AMOUNT = /^\d+(\.\d{1,2})?$/;

/** Parses typed or imported amount text: plain decimals only, no hex, binary, exponent or sign. */
export const parseAmount = (text: string): number | undefined => {
  const value = PLAIN_AMOUNT.test(text) ? Number(text) : NaN;
  return isAmount(value) ? value : undefined;
};
