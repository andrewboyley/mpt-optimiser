import type { FeeOrder, FeeQuote, FeeSchedule } from "./fee-schedule.ts";
import { toMinor } from "./money.ts";

/** Editable estimates for one-off trades; they are not broker quotes. */
export type FeeAssumption = {
  /** Percentage of gross trade value (for example, 0.25 means 0.25%). */
  ratePercent: number;
  /** Minimum fee per trade, in the order's currency. */
  minimumZar: number;
};

function validateFee(fee: FeeAssumption, label: string) {
  if (
    !fee ||
    !Number.isFinite(fee.ratePercent) ||
    fee.ratePercent < 0 ||
    !Number.isFinite(fee.minimumZar) ||
    fee.minimumZar < 0
  ) {
    throw new Error(`${label} fee assumptions must be finite and non-negative`);
  }
}

/** The default profile: the user's own rate and minimum for each side. */
export class StandardFeeSchedule implements FeeSchedule {
  buy: FeeAssumption;
  sell: FeeAssumption;
  constructor(buy: FeeAssumption, sell: FeeAssumption) {
    validateFee(buy, "Buy");
    validateFee(sell, "Sell");
    this.buy = buy;
    this.sell = sell;
  }

  quote({ side, grossCents, currency }: FeeOrder): FeeQuote {
    if (grossCents === 0) return { status: "quoted", feeCents: 0 };
    const assumption = side === "buy" ? this.buy : this.sell;
    const feeCents = Math.max(
      toMinor(assumption.minimumZar, currency),
      Math.round((grossCents * assumption.ratePercent) / 100),
    );
    if (!Number.isSafeInteger(feeCents))
      throw new Error("Estimated fee exceeds the supported cent precision");
    return { status: "quoted", feeCents };
  }
}
