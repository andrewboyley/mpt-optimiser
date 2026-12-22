export type OrderSide = "buy" | "sell";

export type FeeOrder = {
  side: OrderSide;
  ticker: string;
  currency: string;
  /** Gross consideration in the currency's minor units, before fees. */
  grossCents: number;
};

export type FeeQuote =
  | { status: "quoted"; feeCents: number }
  | { status: "unavailable"; reason: string };

/**
 * Prices one order. Implementations must be deterministic, charge nothing for
 * zero gross, and keep gross + fee nondecreasing as gross rises (including at
 * rounding and tariff boundaries): the planner's buy sizing relies on it.
 */
export interface FeeSchedule {
  quote(order: FeeOrder): FeeQuote;
}

/** Raised when the selected profile cannot price a trade the plan needs. */
export class FeeUnavailableError extends Error {
  reasons: string[];
  constructor(reasons: string[]) {
    super(`Fees cannot be estimated: ${reasons.join("; ")}`);
    this.name = "FeeUnavailableError";
    this.reasons = reasons;
  }
}
