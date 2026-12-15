export const toCents = (amount: number) => {
  const value = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(value)) throw new Error("Amount exceeds the supported cent precision");
  return value;
};
export const fromCents = (amountCents: number) => amountCents / 100;
