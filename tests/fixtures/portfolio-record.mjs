const defaultFees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };

/** A saved portfolio in the current shape: one wallet named after `currency` that holds every holding. */
export const savedRecord = (
  holdings,
  { amount = 0, currency = "ZAR", fees = defaultFees } = {},
) => ({
  homeCurrency: currency,
  wallets: [
    {
      id: `wallet-${currency}`,
      name: currency,
      currency,
      amount,
      fees,
      holdings: holdings.map((holding) => ({ currency, ...holding })),
    },
  ],
});
