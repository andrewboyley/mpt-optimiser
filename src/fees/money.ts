export const toCents = (amount: number) => {
  const value = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(value)) throw new Error("Amount exceeds the supported cent precision");
  return value;
};
export const fromCents = (amountCents: number) => amountCents / 100;

const digits = new Map<string, number>();
/** Decimal places of a currency's minor unit, from the browser's own currency data. */
export const minorDigits = (currency: string) => {
  if (!digits.has(currency))
    digits.set(
      currency,
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits!,
    );
  return digits.get(currency)!;
};

export const toMinor = (amount: number, currency: string) => {
  const value = Math.round((amount + Number.EPSILON) * 10 ** minorDigits(currency));
  if (!Number.isSafeInteger(value)) throw new Error("Amount exceeds the supported precision");
  return value;
};
export const fromMinor = (minor: number, currency: string) => minor / 10 ** minorDigits(currency);
