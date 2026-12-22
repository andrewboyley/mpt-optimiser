import { FeeUnavailableError, type FeeOrder, type FeeSchedule } from "./fees/fee-schedule.ts";
import { fromMinor, toMinor } from "./fees/money.ts";

export type PlanHolding = { ticker: string; value: number; currency: string };
export type PlanWallet = { currency: string; amount: number };

export type TradePlanInput = {
  /** Current marked values, each in the holding's own currency. */
  holdings: PlanHolding[];
  targetWeights: Record<string, number>;
  /** Planned investment per currency before net proceeds from recommended sales. */
  wallets: PlanWallet[];
  feeSchedules: Record<string, FeeSchedule>;
  /** Home-currency value of one unit of each currency; the home currency itself is 1. */
  fxRates: Record<string, number>;
  homeCurrency: string;
};

export type Trade = {
  /** 1-based position in the order of placing this wallet's trades; restarts in each wallet. */
  step: number;
  ticker: string;
  currency: string;
  side: "buy" | "sell";
  /** Gross value of the recommended trade, in the holding's currency. */
  grossAmount: number;
  estimatedFeeAmount: number;
  /** Buys are negative cash impact; sells are net proceeds. */
  cashImpactAmount: number;
  /** Part of a buy's cost (gross plus fee) paid from the wallet; zero for sells. */
  fundedByCashAmount: number;
  /** Part of a buy's cost paid from net proceeds of planned sales; zero for sells. */
  fundedBySalesAmount: number;
};

/** A rebalancing order left out of the plan, with the reason. */
export type SkippedTrade = {
  ticker: string;
  currency: string;
  side: "sell";
  grossAmount: number;
  estimatedFeeAmount: number;
  /** A sell that nets nothing (fee at or above its value) is not worth ordering. */
  reason: "fee-not-below-value";
};

/** One wallet's money through the plan, in its own currency. */
export type WalletTotals = {
  currency: string;
  startAmount: number;
  salesAmount: number;
  sellFeesAmount: number;
  purchasesAmount: number;
  buyFeesAmount: number;
  residualAmount: number;
};

/** A currency whose money cannot take every holding to target. */
export type LimitedCurrency = {
  currency: string;
  /** Wallet plus net sale proceeds, in `currency`, available to its buys. */
  availableAmount: number;
};

/** Per-trade and per-wallet figures are in their own currency; plan-wide cash is home currency, for weights only. */
export type TradePlan = {
  trades: Trade[];
  skipped: SkippedTrade[];
  limited: LimitedCurrency[];
  walletTotals: WalletTotals[];
  homeCurrency: string;
  totalFeesAmount: number;
  cashToInvestAmount: number;
  residualCashAmount: number;
  /** Sum of sell gross values less their fees. */
  netSaleProceedsAmount: number;
  /** Total of the buys' `fundedBySalesAmount`. */
  fundedBySalesAmount: number;
  targetValuesAmount: Record<string, number>;
  /** Gross amounts, not guaranteed fills; review broker preview before ordering. */
  estimateOnly: true;
};

function validateMoney(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(`${label} must be a finite non-negative amount`);
}

type Book = {
  currency: string;
  rate: number;
  start: number;
  cash: number;
  ownCash: number;
  sales: number;
  sellFees: number;
  purchases: number;
  buyFees: number;
  fundedBySales: number;
  needs: { ticker: string; amount: number }[];
};

/**
 * Rebalances current marked values toward HRP weights, one wallet per currency.
 * Fees are charged only on generated trades, never on the historical return series.
 */
export function planTrades(input: TradePlanInput): TradePlan {
  const { homeCurrency, fxRates } = input;
  const rateOf = (currency: string) => {
    const rate = currency === homeCurrency ? 1 : fxRates[currency];
    if (!(Number.isFinite(rate) && rate > 0)) throw new Error(`No FX rate for ${currency}`);
    return rate;
  };
  const home = (minor: number, currency: string) => fromMinor(minor, currency) * rateOf(currency);
  const homeRounded = (amount: number) => fromMinor(toMinor(amount, homeCurrency), homeCurrency);

  const books = new Map<string, Book>();
  const book = (currency: string) => {
    if (!books.has(currency))
      books.set(currency, {
        currency,
        rate: rateOf(currency),
        start: 0,
        cash: 0,
        ownCash: 0,
        sales: 0,
        sellFees: 0,
        purchases: 0,
        buyFees: 0,
        fundedBySales: 0,
        needs: [],
      });
    return books.get(currency)!;
  };
  for (const wallet of input.wallets) {
    validateMoney(wallet.amount, `Wallet ${wallet.currency}`);
    book(wallet.currency).start += toMinor(wallet.amount, wallet.currency);
  }
  const holdingOf = new Map<string, PlanHolding>();
  for (const holding of input.holdings) {
    validateMoney(holding.value, `Holding ${holding.ticker}`);
    holdingOf.set(holding.ticker, holding);
    book(holding.currency);
  }
  for (const b of books.values()) b.cash = b.ownCash = b.start;

  const tickers = [...new Set([...holdingOf.keys(), ...Object.keys(input.targetWeights)])].sort();
  for (const ticker of tickers)
    if (!holdingOf.has(ticker)) throw new Error(`No currency known for ${ticker}`);
  const weights = Object.values(input.targetWeights);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (
    !tickers.length ||
    !Number.isFinite(weightTotal) ||
    weightTotal <= 0 ||
    weights.some((weight) => !Number.isFinite(weight) || weight < 0) ||
    Math.abs(weightTotal - 1) > 1e-8
  ) {
    throw new Error("Target weights must be finite, non-negative, and sum to one");
  }

  let totalHome = 0;
  for (const b of books.values()) totalHome += home(b.start, b.currency);
  for (const h of holdingOf.values()) totalHome += h.value * rateOf(h.currency);

  const feeMinor = (currency: string, order: Omit<FeeOrder, "currency">) => {
    const schedule = input.feeSchedules[currency];
    if (!schedule) throw new FeeUnavailableError([`No fee schedule for ${currency}`]);
    const quote = schedule.quote({ ...order, currency });
    if (quote.status === "unavailable") throw new FeeUnavailableError([quote.reason]);
    return quote.feeCents;
  };

  const targetMinor: Record<string, number> = Object.create(null);
  for (const ticker of tickers) {
    const { currency } = holdingOf.get(ticker)!;
    targetMinor[ticker] = toMinor(
      ((input.targetWeights[ticker] ?? 0) * totalHome) / rateOf(currency),
      currency,
    );
  }

  const skipped: SkippedTrade[] = [];
  const sells: { ticker: string; currency: string; gross: number; fee: number }[] = [];
  for (const ticker of tickers) {
    const { currency, value } = holdingOf.get(ticker)!;
    const b = book(currency);
    const current = toMinor(value, currency);
    const difference = targetMinor[ticker] - current;
    if (difference < 0) {
      const gross = Math.min(-difference, current);
      const fee = feeMinor(currency, { side: "sell", ticker, grossCents: gross });
      if (fee >= gross) {
        skipped.push({
          ticker,
          currency,
          side: "sell",
          grossAmount: fromMinor(gross, currency),
          estimatedFeeAmount: fromMinor(fee, currency),
          reason: "fee-not-below-value",
        });
        continue;
      }
      sells.push({ ticker, currency, gross, fee });
      b.cash += gross - fee;
      b.sales += gross;
      b.sellFees += fee;
    } else if (difference > 0) b.needs.push({ ticker, amount: difference });
  }

  const buyCost = (b: Book, ticker: string, gross: number) =>
    gross + feeMinor(b.currency, { side: "buy", ticker, grossCents: gross });
  /**
   * Spends one wallet on its most underweight holdings first: every buy takes a holding down to the
   * same remaining shortfall (`level`), the smallest one the money allows, which minimises the sum of
   * squared weight deviations. A buy whose fee is not below its value is left out.
   */
  function waterFill(b: Book) {
    const amountsAt = (level: number) => {
      const amounts = new Map<string, number>();
      let cost = 0;
      for (const { ticker, amount } of b.needs) {
        const gross = amount - level;
        if (gross <= 0) continue;
        const fee = feeMinor(b.currency, { side: "buy", ticker, grossCents: gross });
        if (fee >= gross) continue;
        amounts.set(ticker, gross);
        cost += gross + fee;
      }
      return { amounts, cost };
    };
    let low = 0,
      high = Math.max(0, ...b.needs.map((n) => n.amount));
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (amountsAt(mid).cost <= b.cash) high = mid;
      else low = mid + 1;
    }
    return { level: low, amounts: amountsAt(low).amounts };
  }
  type Pending = {
    ticker: string;
    currency: string;
    side: "buy" | "sell";
    gross: number;
    fee: number;
  };
  /**
   * Trades are grouped by wallet, because money cannot move between wallets. The wallet whose
   * trades together close the most distance to target comes first; ties go to the larger home total,
   * then the currency code. Within a wallet each step places the eligible trade that most reduces
   * the squared distance (holdings in home value). A buy is eligible once the wallet's start amount
   * plus sales already placed covers gross plus fee; sells always are. Ties: larger amount, sells
   * before buys, then ticker (only between otherwise identical trades, so the sequence of amounts
   * never depends on names or input order).
   */
  function orderTrades(all: Pending[]): Pending[] {
    const gap = new Map<string, number>();
    for (const ticker of tickers) {
      const { currency, value } = holdingOf.get(ticker)!;
      gap.set(
        ticker,
        home(toMinor(value, currency), currency) - home(targetMinor[ticker], currency),
      );
    }
    const homeGross = (t: Pending) => home(t.gross, t.currency);
    const reduction = (t: Pending) => {
      const before = gap.get(t.ticker)!;
      const after = before + (t.side === "buy" ? 1 : -1) * homeGross(t);
      return before * before - after * after;
    };
    const near = (x: number, y: number) =>
      Math.abs(x - y) <= 1e-9 * Math.max(Math.abs(x), Math.abs(y), 1);
    const text = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
    const better = (x: Pending, y: Pending) => {
      const [rx, ry] = [reduction(x), reduction(y)];
      if (!near(rx, ry)) return rx > ry;
      const [hx, hy] = [homeGross(x), homeGross(y)];
      if (!near(hx, hy)) return hx > hy;
      return ((x.side === y.side ? 0 : x.side === "sell" ? -1 : 1) || text(x.ticker, y.ticker)) < 0;
    };
    const groups = [...books.values()].map((b) => {
      const mine = all.filter((t) => t.currency === b.currency);
      return {
        currency: b.currency,
        mine,
        closes: mine.reduce((sum, t) => sum + reduction(t), 0),
        homeTotal: mine.reduce((sum, t) => sum + homeGross(t), 0),
      };
    });
    groups.sort(
      (x, y) =>
        (near(x.closes, y.closes) ? 0 : y.closes - x.closes) ||
        (near(x.homeTotal, y.homeTotal) ? 0 : y.homeTotal - x.homeTotal) ||
        text(x.currency, y.currency),
    );
    const ordered: Pending[] = [];
    for (const group of groups) {
      let balance = book(group.currency).start;
      const left = [...group.mine];
      while (left.length) {
        let pick = -1;
        left.forEach((t, i) => {
          if (t.side === "buy" && t.gross + t.fee > balance) return;
          if (pick < 0 || better(t, left[pick])) pick = i;
        });
        if (pick < 0) throw new Error("Planned buys exceed their wallets");
        const [t] = left.splice(pick, 1);
        balance += t.side === "buy" ? -(t.gross + t.fee) : t.gross - t.fee;
        gap.set(t.ticker, gap.get(t.ticker)! + (t.side === "buy" ? 1 : -1) * homeGross(t));
        ordered.push(t);
      }
    }
    return ordered;
  }
  return finish();

  function finish(): TradePlan {
    const limited: LimitedCurrency[] = [];
    const buys = [...books.values()].flatMap((b) => {
      const { level, amounts } = waterFill(b);
      if (level > 0)
        limited.push({ currency: b.currency, availableAmount: fromMinor(b.cash, b.currency) });
      return [...amounts].map(([ticker, gross]) => ({
        b,
        ticker,
        gross,
        fee: buyCost(b, ticker, gross) - gross,
      }));
    });
    const trades: Trade[] = [];
    const stepIn = new Map<string, number>();
    for (const order of orderTrades([
      ...sells.map((s) => ({ ...s, side: "sell" as const })),
      ...buys.map(({ b, ...rest }) => ({ ...rest, currency: b.currency, side: "buy" as const })),
    ])) {
      stepIn.set(order.currency, (stepIn.get(order.currency) ?? 0) + 1);
      const b = book(order.currency);
      const { ticker, gross, fee, side } = order;
      if (side === "sell") {
        trades.push({
          step: stepIn.get(order.currency)!,
          ticker,
          currency: b.currency,
          side,
          grossAmount: fromMinor(gross, b.currency),
          estimatedFeeAmount: fromMinor(fee, b.currency),
          cashImpactAmount: fromMinor(gross - fee, b.currency),
          fundedByCashAmount: 0,
          fundedBySalesAmount: 0,
        });
        continue;
      }
      const cost = gross + fee;
      const fromCash = Math.min(cost, b.ownCash);
      b.ownCash -= fromCash;
      b.fundedBySales += cost - fromCash;
      b.cash -= cost;
      b.purchases += gross;
      b.buyFees += fee;
      trades.push({
        step: stepIn.get(order.currency)!,
        ticker,
        currency: b.currency,
        side,
        grossAmount: fromMinor(gross, b.currency),
        estimatedFeeAmount: fromMinor(fee, b.currency),
        cashImpactAmount: -fromMinor(cost, b.currency),
        fundedByCashAmount: fromMinor(fromCash, b.currency),
        fundedBySalesAmount: fromMinor(cost - fromCash, b.currency),
      });
    }

    let fees = 0,
      cashIn = 0,
      residual = 0,
      netSales = 0,
      bySales = 0;
    const walletTotals = [...books.values()].map((b): WalletTotals => {
      const m = (minor: number) => fromMinor(minor, b.currency);
      fees += home(b.sellFees + b.buyFees, b.currency);
      cashIn += home(b.start, b.currency);
      residual += home(b.cash, b.currency);
      netSales += home(b.sales - b.sellFees, b.currency);
      bySales += home(b.fundedBySales, b.currency);
      return {
        currency: b.currency,
        startAmount: m(b.start),
        salesAmount: m(b.sales),
        sellFeesAmount: m(b.sellFees),
        purchasesAmount: m(b.purchases),
        buyFeesAmount: m(b.buyFees),
        residualAmount: m(b.cash),
      };
    });
    return {
      trades,
      skipped,
      limited,
      walletTotals,
      homeCurrency,
      totalFeesAmount: homeRounded(fees),
      cashToInvestAmount: homeRounded(cashIn),
      residualCashAmount: homeRounded(residual),
      netSaleProceedsAmount: homeRounded(netSales),
      fundedBySalesAmount: homeRounded(bySales),
      targetValuesAmount: Object.fromEntries(
        tickers.map((ticker) => [
          ticker,
          homeRounded(home(targetMinor[ticker], holdingOf.get(ticker)!.currency)),
        ]),
      ),
      estimateOnly: true,
    };
  }
}
