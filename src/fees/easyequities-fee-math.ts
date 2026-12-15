/** Rates are fractions scaled by 1e8 (1% = 1_000_000), so all arithmetic is exact. */
export const RATE_SCALE = 100_000_000n;

export type EasyEquitiesRates = {
  brokerage: bigint;
  brokerageMinimumCents: bigint;
  settlement: bigint;
  investorProtection: bigint;
  vat: bigint;
};

export type EasyEquitiesFeeComponents = {
  brokerageCents: bigint;
  /** Settlement, investor protection and VAT exact to 1e-16 cents are folded into the total. */
  totalCents: bigint;
};

const roundHalfUpDiv = (numerator: bigint, denominator: bigint) =>
  (2n * numerator + denominator) / (2n * denominator);

/**
 * Brokerage is rounded to the cent and floored at the per-order minimum.
 * Settlement and investor protection stay at full precision, VAT applies to
 * all three, and only the aggregate is rounded. Each step is nondecreasing in
 * gross, so the total is too.
 */
export function easyEquitiesFee(grossCents: bigint, rates: EasyEquitiesRates) {
  if (grossCents === 0n) return { brokerageCents: 0n, totalCents: 0n };
  const rounded = roundHalfUpDiv(grossCents * rates.brokerage, RATE_SCALE);
  const brokerageCents =
    rounded > rates.brokerageMinimumCents ? rounded : rates.brokerageMinimumCents;
  const charges =
    brokerageCents * RATE_SCALE + grossCents * (rates.settlement + rates.investorProtection);
  const totalCents = roundHalfUpDiv(charges * (RATE_SCALE + rates.vat), RATE_SCALE * RATE_SCALE);
  return { brokerageCents, totalCents };
}
