const grouped = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Display amount: grouped thousands, two decimals. */
export const formatGrouped = (amount: number) => grouped.format(amount);

/** Display weight: percentage with two decimals, used for every weight on screen. */
export const formatWeight = (weight: number) => `${(weight * 100).toFixed(2)}%`;

/** Display money: the browser's currency format with that currency's own decimals. */
export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);

/** "Name wallet (CODE)", or just "CODE wallet" when the name is the currency code. */
export const walletLabel = (name: string, currency: string) =>
  name === currency ? `${name} wallet` : `${name} wallet (${currency})`;
