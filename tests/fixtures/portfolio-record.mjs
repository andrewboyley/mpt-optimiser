const defaultFees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };

/** A saved portfolio in the current shape; every holding is in `currency` and has a wallet there. */
export const savedRecord = (
  holdings,
  { amount = 0, currency = "ZAR", fees = defaultFees } = {},
) => ({
  holdings: holdings.map((holding) => ({ currency, ...holding })),
  wallets: [{ currency, amount }],
  fees: { [currency]: fees },
});
