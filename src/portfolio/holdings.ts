import { DEFAULT_WALLET } from "../defaults.ts";
import { zeroFees } from "../fees/fee-profile.ts";
import { isSymbol, normaliseSymbol } from "../market/symbol.ts";
import type { Holding, Portfolio, Wallet } from "./types.ts";
import {
  MAX_AMOUNT,
  MAX_HOLDINGS,
  MAX_WALLET_NAME,
  isAmountIn,
  isCurrency,
  sameName,
} from "./rules.ts";

export type Valid<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      message: string;
      /** Set when a symbol was refused because its provider currency is not the wallet's. */
      mismatch?: { symbol: string; currency: string };
    };

export const INVALID_HOLDING_MESSAGE = `Enter a valid symbol and a non-negative value of at most ${MAX_AMOUNT.toLocaleString("en-US")}, using the currency's decimals.`;
const NO_WALLET = "There is no such wallet.";

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });
const newId = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);

export const walletIdFor = (currency: string) => `wallet-${currency}`;
export const newWallet = (id: string, name: string, currency: string): Wallet => ({
  id,
  name,
  currency,
  amount: 0,
  fees: zeroFees(),
  holdings: [],
});

export const emptyPortfolio = (): Portfolio => {
  const { currency } = DEFAULT_WALLET;
  return {
    homeCurrency: currency,
    wallets: [
      { ...newWallet(walletIdFor(currency), currency, currency), amount: DEFAULT_WALLET.amount },
    ],
  };
};

export const holdingCount = (portfolio: Portfolio) =>
  portfolio.wallets.reduce((count, w) => count + w.holdings.length, 0);

export const findWallet = (portfolio: Portfolio, id: string) =>
  portfolio.wallets.find((w) => w.id === id);

/** The first wallet in a currency, which is where a refused symbol is offered a home. */
export const walletForCurrency = (portfolio: Portfolio, currency: string) =>
  portfolio.wallets.find((w) => w.currency === currency);

/** A name for a new wallet in `currency`: the code, or "CODE 2", "CODE 3" while taken. */
export function freeWalletName(portfolio: Portfolio, currency: string) {
  let name = currency;
  for (let n = 2; portfolio.wallets.some((w) => sameName(w.name, name)); n++)
    name = `${currency} ${n}`;
  return name;
}

const withWallet = (portfolio: Portfolio, id: string, change: (wallet: Wallet) => Wallet) => ({
  ...portfolio,
  wallets: portfolio.wallets.map((w) => (w.id === id ? change(w) : w)),
});

export const hasHolding = (wallet: Wallet, symbol: string) =>
  wallet.holdings.some((h) => h.ticker === normaliseSymbol(symbol));

/** Adds a holding to a wallet, or replaces the value of one with the same symbol there. `meta` is what the provider confirmed. */
export function addHolding(
  portfolio: Portfolio,
  walletId: string,
  symbolInput: string,
  amount: number | null | undefined,
  meta: { currency: string; exchange?: string; type?: string },
): Valid<Portfolio> {
  const wallet = findWallet(portfolio, walletId);
  if (!wallet) return fail(NO_WALLET);
  const ticker = normaliseSymbol(symbolInput);
  if (!isSymbol(ticker) || !isCurrency(meta.currency) || !isAmountIn(amount, meta.currency))
    return fail(INVALID_HOLDING_MESSAGE);
  if (meta.currency !== wallet.currency)
    return {
      ok: false,
      message: `${ticker} trades in ${meta.currency}. Add it to a ${meta.currency} wallet.`,
      mismatch: { symbol: ticker, currency: meta.currency },
    };
  if (!hasHolding(wallet, ticker) && holdingCount(portfolio) >= MAX_HOLDINGS)
    return fail(`A portfolio holds at most ${MAX_HOLDINGS} holdings.`);
  const holding: Holding = { ticker, value: amount, currency: meta.currency };
  if (meta.exchange) holding.exchange = meta.exchange;
  if (meta.type) holding.type = meta.type;
  return {
    ok: true,
    value: withWallet(portfolio, walletId, (w) => ({
      ...w,
      holdings: hasHolding(w, ticker)
        ? w.holdings.map((h) => (h.ticker === ticker ? holding : h))
        : [...w.holdings, holding],
    })),
  };
}

/** Changes the value of an existing holding in one wallet. */
export function updateHolding(
  portfolio: Portfolio,
  walletId: string,
  symbolInput: string,
  amount: number | null | undefined,
): Valid<Portfolio> {
  const wallet = findWallet(portfolio, walletId);
  if (!wallet) return fail(NO_WALLET);
  const ticker = normaliseSymbol(symbolInput);
  const current = wallet.holdings.find((h) => h.ticker === ticker);
  if (!current) return fail(`${ticker} is not in ${wallet.name}.`);
  return addHolding(portfolio, walletId, ticker, amount, current);
}

export function removeHolding(
  portfolio: Portfolio,
  walletId: string,
  symbolInput: string,
): Valid<Portfolio> {
  const wallet = findWallet(portfolio, walletId);
  if (!wallet) return fail(NO_WALLET);
  const ticker = normaliseSymbol(symbolInput);
  if (!hasHolding(wallet, ticker)) return fail(`${ticker} is not in ${wallet.name}.`);
  return {
    ok: true,
    value: withWallet(portfolio, walletId, (w) => ({
      ...w,
      holdings: w.holdings.filter((h) => h.ticker !== ticker),
    })),
  };
}

/** Puts a removed holding back at its old position (clamped) in its wallet, or replaces one added since. */
export function restoreHolding(
  portfolio: Portfolio,
  walletId: string,
  holding: Holding,
  index: number,
): Portfolio {
  return withWallet(portfolio, walletId, (w) => {
    const others = w.holdings.filter((h) => h.ticker !== holding.ticker);
    others.splice(Math.min(Math.max(index, 0), others.length), 0, holding);
    return { ...w, holdings: others };
  });
}

export const clearHoldings = (portfolio: Portfolio): Portfolio => ({
  ...portfolio,
  wallets: portfolio.wallets.map((w) => ({ ...w, holdings: [] })),
});

/** A blank name falls back to the currency code; the rest is trimmed and checked against the other wallets. */
function checkName(portfolio: Portfolio, input: string, fallback: string, ignoreId?: string) {
  const name = input.trim() || fallback;
  if (!name) return fail("Enter a wallet name.");
  if (name.length > MAX_WALLET_NAME)
    return fail(`A wallet name has at most ${MAX_WALLET_NAME} characters.`);
  if (portfolio.wallets.some((w) => w.id !== ignoreId && sameName(w.name, name)))
    return fail(`There is already a wallet named ${name}.`);
  return { ok: true as const, value: name };
}

export function addWallet(
  portfolio: Portfolio,
  nameInput: string,
  currency: string,
  makeId: () => string = newId,
): Valid<Portfolio> {
  if (!isCurrency(currency)) return fail(`${currency} is not a currency wallet.`);
  const name = checkName(portfolio, nameInput, currency);
  if (!name.ok) return name;
  return {
    ok: true,
    value: {
      ...portfolio,
      wallets: [...portfolio.wallets, newWallet(makeId(), name.value, currency)],
    },
  };
}

export function renameWallet(
  portfolio: Portfolio,
  id: string,
  nameInput: string,
): Valid<Portfolio> {
  if (!findWallet(portfolio, id)) return fail(NO_WALLET);
  const name = checkName(portfolio, nameInput, "", id);
  if (!name.ok) return name;
  return { ok: true, value: withWallet(portfolio, id, (w) => ({ ...w, name: name.value })) };
}

export function removeWallet(portfolio: Portfolio, id: string): Valid<Portfolio> {
  const wallet = findWallet(portfolio, id);
  if (!wallet) return fail(NO_WALLET);
  if (wallet.holdings.length) return fail(`${wallet.name} still has holdings, so it stays.`);
  if (portfolio.wallets.length === 1) return fail("The last wallet cannot be removed.");
  return {
    ok: true,
    value: { ...portfolio, wallets: portfolio.wallets.filter((w) => w.id !== id) },
  };
}

export type ImportRow = { wallet?: string; ticker: string; currency: string; value: number };

/**
 * Replaces every wallet's holdings with the rows. A row names its wallet (ignoring case) or, in the
 * earlier formats, takes the first wallet in its currency. A wallet that does not exist is created
 * with that name (or the currency code) and the row's currency. Cash and fees are kept.
 */
export function importHoldings(
  portfolio: Portfolio,
  rows: ImportRow[],
  makeId: () => string = newId,
): Valid<Portfolio> {
  const wallets: Wallet[] = portfolio.wallets.map((w) => ({ ...w, holdings: [] }));
  for (const { wallet: named, ticker, currency, value } of rows) {
    let target = named
      ? wallets.find((w) => sameName(w.name, named))
      : wallets.find((w) => w.currency === currency);
    if (target && target.currency !== currency)
      return fail(
        `${ticker}: wallet ${target.name} is a ${target.currency} wallet, not ${currency}. Nothing was imported.`,
      );
    if (!target) {
      const name = named ?? currency;
      if (wallets.some((w) => sameName(w.name, name)))
        return fail(
          `A wallet named ${name} already exists in another currency. Nothing was imported.`,
        );
      target = newWallet(makeId(), name, currency);
      wallets.push(target);
    }
    target.holdings.push({ ticker, value, currency });
  }
  return { ok: true, value: { ...portfolio, wallets } };
}

/** The currency risk is measured in: the saved one while a wallet still uses it, else the first wallet's. */
export const effectiveHomeCurrency = (portfolio: Portfolio) =>
  portfolio.wallets.some((w) => w.currency === portfolio.homeCurrency)
    ? portfolio.homeCurrency
    : portfolio.wallets[0].currency;

/** Only a currency one of the wallets uses can be measured in. */
export function setHomeCurrency(portfolio: Portfolio, currency: string): Valid<Portfolio> {
  if (!portfolio.wallets.some((w) => w.currency === currency))
    return fail(`No wallet uses ${currency}.`);
  return { ok: true, value: { ...portfolio, homeCurrency: currency } };
}
