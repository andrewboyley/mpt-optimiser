const grouped = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Display amount: grouped thousands, two decimals. */
export const formatGrouped = (amount: number) => grouped.format(amount);
