import {
  planTrades,
  type PlanHolding,
  type PlanWallet,
  type TradePlanInput,
} from "../../src/trade-plan.ts";

type ByCurrency = Omit<TradePlanInput, "holdings" | "wallets"> & {
  holdings: Omit<PlanHolding, "walletId">[];
  wallets: Omit<PlanWallet, "id" | "name">[];
};

/** Plans with one wallet per currency, its id and name the currency code, as before wallets were accounts. */
export const planByCurrency = (input: ByCurrency) => {
  const wallets = input.wallets.map((w) => ({ ...w, id: w.currency, name: w.currency }));
  for (const { currency } of input.holdings)
    if (!wallets.some((w) => w.id === currency))
      wallets.push({ id: currency, name: currency, currency, amount: 0 });
  return planTrades({
    ...input,
    wallets,
    holdings: input.holdings.map((h) => ({ ...h, walletId: h.currency })),
  });
};
