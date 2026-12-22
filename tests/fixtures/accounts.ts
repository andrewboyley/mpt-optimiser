import type { Portfolio, Wallet } from "../../src/portfolio/types.ts";

const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };

/** A wallet named and identified by its currency unless `id` or `name` say otherwise. */
export const account = (
  currency: string,
  holdings: { ticker: string; value: number }[] = [],
  { amount = 0, fees = zero, id = `wallet-${currency}`, name = currency } = {},
): Wallet => ({
  id,
  name,
  currency,
  amount,
  fees,
  holdings: holdings.map((h) => ({ ...h, currency })),
});

export const portfolioOf = (wallets: Wallet[], homeCurrency = wallets[0].currency): Portfolio => ({
  homeCurrency,
  wallets,
});
