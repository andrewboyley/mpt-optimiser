import { DEFAULT_WALLET } from "../defaults.ts";
import { zeroFees } from "../fees/fee-profile.ts";
import { isSymbol, normaliseSymbol } from "../market/symbol.ts";
import type { Holding, Portfolio, Wallet } from "./types.ts";
import { MAX_AMOUNT, MAX_HOLDINGS, isAmountIn, isCurrency } from "./rules.ts";

export type Valid<T> = { ok: true; value: T } | { ok: false; message: string };

export const INVALID_HOLDING_MESSAGE = `Enter a valid symbol and a non-negative value of at most ${MAX_AMOUNT.toLocaleString("en-US")}, using the currency's decimals.`;

export const emptyPortfolio = (): Portfolio => ({
  holdings: [],
  wallets: [{ ...DEFAULT_WALLET }],
  fees: { [DEFAULT_WALLET.currency]: zeroFees() },
});

/** Adds an empty wallet and zero fees for every currency in use that lacks them. */
export function settle(portfolio: Portfolio): Portfolio {
  const wallets: Wallet[] = [...portfolio.wallets];
  const fees = { ...portfolio.fees };
  for (const { currency } of [...portfolio.wallets, ...portfolio.holdings]) {
    if (!wallets.some((w) => w.currency === currency)) wallets.push({ currency, amount: 0 });
    fees[currency] ??= zeroFees();
  }
  return { ...portfolio, wallets, fees };
}

export const hasHolding = (portfolio: Portfolio, symbol: string) =>
  portfolio.holdings.some((h) => h.ticker === normaliseSymbol(symbol));

const withHoldings = (portfolio: Portfolio, holdings: Holding[]): Portfolio =>
  settle({ ...portfolio, holdings });

/** Adds a holding, or replaces the value of one with the same symbol. `meta` is what the provider confirmed. */
export function addHolding(
  portfolio: Portfolio,
  symbolInput: string,
  amount: number | null | undefined,
  meta: { currency: string; exchange?: string; type?: string },
): Valid<Portfolio> {
  const ticker = normaliseSymbol(symbolInput);
  if (!isSymbol(ticker) || !isCurrency(meta.currency) || !isAmountIn(amount, meta.currency))
    return { ok: false, message: INVALID_HOLDING_MESSAGE };
  if (!hasHolding(portfolio, ticker) && portfolio.holdings.length >= MAX_HOLDINGS)
    return { ok: false, message: `A portfolio holds at most ${MAX_HOLDINGS} holdings.` };
  const holding: Holding = { ticker, value: amount, currency: meta.currency };
  if (meta.exchange) holding.exchange = meta.exchange;
  if (meta.type) holding.type = meta.type;
  return {
    ok: true,
    value: withHoldings(
      portfolio,
      hasHolding(portfolio, ticker)
        ? portfolio.holdings.map((h) => (h.ticker === ticker ? holding : h))
        : [...portfolio.holdings, holding],
    ),
  };
}

/** Changes the value of an existing holding. */
export function updateHolding(
  portfolio: Portfolio,
  symbolInput: string,
  amount: number | null | undefined,
): Valid<Portfolio> {
  const ticker = normaliseSymbol(symbolInput);
  const current = portfolio.holdings.find((h) => h.ticker === ticker);
  if (!current) return { ok: false, message: `${ticker} is not in this portfolio.` };
  return addHolding(portfolio, ticker, amount, current);
}

export function removeHolding(portfolio: Portfolio, symbolInput: string): Valid<Portfolio> {
  const ticker = normaliseSymbol(symbolInput);
  if (!hasHolding(portfolio, ticker))
    return { ok: false, message: `${ticker} is not in this portfolio.` };
  return {
    ok: true,
    value: withHoldings(
      portfolio,
      portfolio.holdings.filter((h) => h.ticker !== ticker),
    ),
  };
}

/** Puts a removed holding back at its old position (clamped), or replaces one added since. */
export function restoreHolding(portfolio: Portfolio, holding: Holding, index: number): Portfolio {
  const others = portfolio.holdings.filter((h) => h.ticker !== holding.ticker);
  others.splice(Math.min(Math.max(index, 0), others.length), 0, holding);
  return withHoldings(portfolio, others);
}

export const replaceHoldings = (portfolio: Portfolio, holdings: Holding[]): Portfolio =>
  withHoldings(portfolio, holdings);

export function addWallet(portfolio: Portfolio, currency: string): Valid<Portfolio> {
  if (!isCurrency(currency)) return { ok: false, message: `${currency} is not a currency wallet.` };
  if (portfolio.wallets.some((w) => w.currency === currency))
    return { ok: false, message: `There is already a ${currency} wallet.` };
  return {
    ok: true,
    value: settle({ ...portfolio, wallets: [...portfolio.wallets, { currency, amount: 0 }] }),
  };
}

export function removeWallet(portfolio: Portfolio, currency: string): Valid<Portfolio> {
  if (!portfolio.wallets.some((w) => w.currency === currency))
    return { ok: false, message: `There is no ${currency} wallet.` };
  if (portfolio.holdings.some((h) => h.currency === currency))
    return { ok: false, message: `${currency} is still held, so its wallet stays.` };
  if (portfolio.wallets.length === 1)
    return { ok: false, message: "The last wallet cannot be removed." };
  const { [currency]: _gone, ...fees } = portfolio.fees;
  return {
    ok: true,
    value: {
      ...portfolio,
      wallets: portfolio.wallets.filter((w) => w.currency !== currency),
      fees,
    },
  };
}
