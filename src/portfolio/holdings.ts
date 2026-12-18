import type { Holding, Portfolio } from "../analysis.ts";
import { defaultMarket } from "../market/default.ts";
import { isTicker, normaliseTicker } from "../market/profile.ts";
import { MAX_HOLDINGS, isAmount } from "./rules.ts";

export type Valid<T> = { ok: true; value: T } | { ok: false; message: string };

export const INVALID_HOLDING_MESSAGE = `Enter a valid ${defaultMarket.name} ticker and a non-negative value of at most ${defaultMarket.maxAmount.toLocaleString("en-US")} ${defaultMarket.currency}.`;

export const emptyPortfolio = (): Portfolio => ({
  holdings: [],
  cashToInvest: 0,
  buyFee: 0,
  buyMinimum: 0,
  sellFee: 0,
  sellMinimum: 0,
});

export const hasHolding = (portfolio: Portfolio, ticker: string) =>
  portfolio.holdings.some((h) => h.ticker === normaliseTicker(defaultMarket, ticker));

const withHoldings = (portfolio: Portfolio, holdings: Holding[]): Portfolio => ({
  ...portfolio,
  holdings,
});

/** Adds a holding, or replaces the value of one with the same ticker. */
export function addHolding(
  portfolio: Portfolio,
  tickerInput: string,
  amount: number | null | undefined,
): Valid<Portfolio> {
  const ticker = normaliseTicker(defaultMarket, tickerInput);
  if (!isTicker(defaultMarket, ticker) || !isAmount(amount))
    return { ok: false, message: INVALID_HOLDING_MESSAGE };
  if (!hasHolding(portfolio, ticker) && portfolio.holdings.length >= MAX_HOLDINGS)
    return { ok: false, message: `A portfolio holds at most ${MAX_HOLDINGS} holdings.` };
  const holding = { ticker, value: amount };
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
  tickerInput: string,
  amount: number | null | undefined,
): Valid<Portfolio> {
  if (!hasHolding(portfolio, tickerInput))
    return {
      ok: false,
      message: `${normaliseTicker(defaultMarket, tickerInput)} is not in this portfolio.`,
    };
  return addHolding(portfolio, tickerInput, amount);
}

export function removeHolding(portfolio: Portfolio, tickerInput: string): Valid<Portfolio> {
  const ticker = normaliseTicker(defaultMarket, tickerInput);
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

export function setCashToInvest(portfolio: Portfolio, amount: number): Valid<Portfolio> {
  if (!isAmount(amount))
    return { ok: false, message: "Cash to invest must be a non-negative number." };
  return { ok: true, value: { ...portfolio, cashToInvest: amount } };
}
