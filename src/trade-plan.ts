import { FeeUnavailableError, type FeeOrder, type FeeSchedule } from "./fees/fee-schedule.ts";
import { fromMinor, toMinor } from "./fees/money.ts";

/** A trade whose estimated fee is a larger share of its gross value than this is left out. */
export const FEE_FLAG_RATIO = 0.01;

export type PlanHolding = { ticker: string; value: number; currency: string; walletId: string };
/** One wallet account: its cash in its own currency; `id` is what trades and fee schedules key on. */
export type PlanWallet = { id: string; name: string; currency: string; amount: number };

export type TradePlanInput = {
  /** Current marked values, each in its wallet's currency. A symbol may sit in several wallets. */
  holdings: PlanHolding[];
  /** Global target weights over distinct symbols, as computed across every wallet. */
  targetWeights: Record<string, number>;
  /** Planned investment per wallet before net proceeds from recommended sales. */
  wallets: PlanWallet[];
  /** Fee schedule of each wallet, keyed by wallet id. */
  feeSchedules: Record<string, FeeSchedule>;
  /** Home-currency value of one unit of each currency; the home currency itself is 1. */
  fxRates: Record<string, number>;
  homeCurrency: string;
};

export type Trade = {
  /** The wallet this trade belongs to; trades are grouped by it. */
  walletId: string;
  /** 1-based position in the order of placing this wallet's trades; restarts in each wallet. */
  step: number;
  ticker: string;
  currency: string;
  side: "buy" | "sell";
  /** Gross value of the recommended trade, in the wallet's currency. */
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
  walletId: string;
  ticker: string;
  currency: string;
  side: "buy" | "sell";
  grossAmount: number;
  estimatedFeeAmount: number;
  /** A sell that nets nothing (fee at or above its value), or any trade whose fee is over 1% of it. */
  reason: "fee-not-below-value" | "fee-over-1-percent";
};

/** One wallet's money through the plan, in its own currency. */
export type WalletTotals = {
  id: string;
  name: string;
  currency: string;
  startAmount: number;
  salesAmount: number;
  sellFeesAmount: number;
  purchasesAmount: number;
  buyFeesAmount: number;
  residualAmount: number;
};

/** A wallet whose money cannot take its holdings to target. */
export type LimitedWallet = {
  walletId: string;
  currency: string;
  /** Wallet plus net sale proceeds, in the wallet's currency, available to its buys. */
  availableAmount: number;
};

/** Per-trade and per-wallet figures are in their own currency; plan-wide cash is home currency, for weights only. */
export type TradePlan = {
  trades: Trade[];
  skipped: SkippedTrade[];
  limited: LimitedWallet[];
  /** Holdings left above target because selling them could not be redeployed in their wallet. */
  aboveTarget: { walletId: string; ticker: string }[];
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
  id: string;
  name: string;
  currency: string;
  start: number;
  cash: number;
  ownCash: number;
  sales: number;
  sellFees: number;
  purchases: number;
  buyFees: number;
  fundedBySales: number;
  /** Minor-unit value of each symbol this wallet holds. */
  holds: Map<string, number>;
  needs: { ticker: string; amount: number }[];
};

/**
 * Rebalances toward one set of global HRP weights, planning each wallet on its own: a wallet spends
 * only its cash and its own sales, on its own holdings. Wallets are planned largest total value
 * first (then id, never name), each toward a symbol's global target counting what is held and what
 * earlier wallets plan, so a symbol held in two wallets is one asset and is not bought past target.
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
  for (const wallet of input.wallets) {
    validateMoney(wallet.amount, `Wallet ${wallet.name}`);
    if (books.has(wallet.id)) throw new Error(`Wallet ${wallet.id} is listed twice`);
    rateOf(wallet.currency);
    const start = toMinor(wallet.amount, wallet.currency);
    books.set(wallet.id, {
      id: wallet.id,
      name: wallet.name,
      currency: wallet.currency,
      start,
      cash: start,
      ownCash: start,
      sales: 0,
      sellFees: 0,
      purchases: 0,
      buyFees: 0,
      fundedBySales: 0,
      holds: new Map(),
      needs: [],
    });
  }
  const currencyOf = new Map<string, string>();
  const currentMinor: Record<string, number> = Object.create(null);
  for (const holding of input.holdings) {
    validateMoney(holding.value, `Holding ${holding.ticker}`);
    const b = books.get(holding.walletId);
    if (!b) throw new Error(`No wallet ${holding.walletId} for ${holding.ticker}`);
    if (holding.currency !== b.currency)
      throw new Error(`${holding.ticker} is in ${holding.currency}, not ${b.currency}`);
    if (b.holds.has(holding.ticker))
      throw new Error(`${holding.ticker} is listed twice in one wallet`);
    const minor = toMinor(holding.value, holding.currency);
    b.holds.set(holding.ticker, minor);
    currencyOf.set(holding.ticker, holding.currency);
    currentMinor[holding.ticker] = (currentMinor[holding.ticker] ?? 0) + minor;
  }

  const tickers = [...new Set([...currencyOf.keys(), ...Object.keys(input.targetWeights)])].sort();
  for (const ticker of tickers)
    if (!currencyOf.has(ticker)) throw new Error(`No currency known for ${ticker}`);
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
  for (const ticker of tickers)
    totalHome += home(currentMinor[ticker] ?? 0, currencyOf.get(ticker)!);

  const feeMinor = (b: Book, order: Omit<FeeOrder, "currency">) => {
    const schedule = input.feeSchedules[b.id];
    if (!schedule) throw new FeeUnavailableError([`No fee schedule for ${b.name}`]);
    const quote = schedule.quote({ ...order, currency: b.currency });
    if (quote.status === "unavailable") throw new FeeUnavailableError([quote.reason]);
    return quote.feeCents;
  };

  const targetMinor: Record<string, number> = Object.create(null);
  for (const ticker of tickers) {
    const currency = currencyOf.get(ticker)!;
    targetMinor[ticker] = toMinor(
      ((input.targetWeights[ticker] ?? 0) * totalHome) / rateOf(currency),
      currency,
    );
  }
  /** Global shortfall per symbol in its own minor units; positive means underweight. */
  const shortfall: Record<string, number> = Object.create(null);
  for (const ticker of tickers)
    shortfall[ticker] = targetMinor[ticker] - (currentMinor[ticker] ?? 0);
  const startingGap = new Map(
    tickers.map((t) => [t, home(-shortfall[t], currencyOf.get(t)!)] as const),
  );

  const skipped: SkippedTrade[] = [];
  const limited: LimitedWallet[] = [];
  type Pending = {
    ticker: string;
    walletId: string;
    currency: string;
    side: "buy" | "sell";
    gross: number;
    fee: number;
  };
  const pending: Pending[] = [];

  const walletHome = (b: Book) => {
    let total = home(b.start, b.currency);
    for (const [ticker, minor] of b.holds) total += home(minor, currencyOf.get(ticker)!);
    return total;
  };
  const planned = [...books.values()].sort(
    (x, y) => walletHome(y) - walletHome(x) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0),
  );

  type Need = { ticker: string; amount: number };
  type Over = { ticker: string; excess: number };
  const orderOf = (b: Book, side: Pending["side"], ticker: string, gross: number): Pending => ({
    ticker,
    walletId: b.id,
    currency: b.currency,
    side,
    gross,
    fee: feeMinor(b, { side, ticker, grossCents: gross }),
  });

  /**
   * Spends `cash` on the most underweight holdings first: every buy takes a holding down to the
   * same remaining shortfall (`level`), the smallest one the money allows, which minimises the sum of
   * squared weight deviations.
   */
  function waterFill(b: Book, needs: Need[], cash: number) {
    const amountsAt = (level: number) => {
      const buys: Pending[] = [];
      let cost = 0;
      for (const { ticker, amount } of needs) {
        if (amount - level <= 0) continue;
        const order = orderOf(b, "buy", ticker, amount - level);
        buys.push(order);
        cost += order.gross + order.fee;
      }
      return { buys, cost };
    };
    let low = 0,
      high = Math.max(0, ...needs.map((n) => n.amount));
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (amountsAt(mid).cost <= cash) high = mid;
      else low = mid + 1;
    }
    return { level: low, buys: amountsAt(low).buys };
  }

  /**
   * A wallet sells only to fund its own buys: its cash first, then the most overweight holdings
   * levelled downward, the least selling that pays for every buy (or all it can, if short).
   */
  function draft(b: Book, needs: Need[], overs: Over[]) {
    const sellsAt = (level: number) =>
      overs.flatMap(({ ticker, excess }) =>
        excess - level > 0 ? [orderOf(b, "sell", ticker, excess - level)] : [],
      );
    const net = (sells: Pending[]) => sells.reduce((sum, s) => sum + s.gross - s.fee, 0);
    const buyCost = needs.reduce((sum, n) => {
      const order = orderOf(b, "buy", n.ticker, n.amount);
      return sum + order.gross + order.fee;
    }, 0);
    let sells: Pending[] = [];
    if (buyCost > b.start && overs.length) {
      const enough = (level: number) => b.start + net(sellsAt(level)) >= buyCost;
      let low = 0,
        high = Math.max(...overs.map((o) => o.excess));
      if (enough(0)) {
        while (low < high) {
          const mid = Math.ceil((low + high) / 2);
          if (enough(mid)) low = mid;
          else high = mid - 1;
        }
      }
      sells = sellsAt(low);
    }
    const cash = b.start + net(sells);
    return { sells, cash, ...waterFill(b, needs, cash) };
  }

  /** Plans one wallet; a trade whose fee is over 1% of its value is dropped and the wallet re-planned. */
  function planWallet(b: Book) {
    const held = tickers.filter((t) => b.holds.has(t));
    const needs = held
      .filter((t) => shortfall[t] > 0)
      .map((ticker) => ({ ticker, amount: shortfall[ticker] }));
    const overs = held
      .filter((t) => shortfall[t] < 0 && b.holds.get(t)! > 0)
      .map((ticker) => ({
        ticker,
        excess: Math.min(-shortfall[ticker], b.holds.get(ticker)!),
      }));
    const dropped = new Set<string>();
    for (;;) {
      const plan = draft(
        b,
        needs.filter((n) => !dropped.has(`buy:${n.ticker}`)),
        overs.filter((o) => !dropped.has(`sell:${o.ticker}`)),
      );
      const orders = [...plan.sells, ...plan.buys];
      const bad = orders
        .filter((o) => o.fee > o.gross * FEE_FLAG_RATIO)
        .sort(
          (x, y) =>
            y.fee * x.gross - x.fee * y.gross ||
            (x.side === y.side ? 0 : x.side === "sell" ? -1 : 1) ||
            (x.ticker < y.ticker ? -1 : 1),
        )[0];
      if (!bad) return commit(b, plan);
      dropped.add(`${bad.side}:${bad.ticker}`);
      skipped.push({
        walletId: b.id,
        ticker: bad.ticker,
        currency: b.currency,
        side: bad.side,
        grossAmount: fromMinor(bad.gross, b.currency),
        estimatedFeeAmount: fromMinor(bad.fee, b.currency),
        reason:
          bad.side === "sell" && bad.fee >= bad.gross
            ? "fee-not-below-value"
            : "fee-over-1-percent",
      });
    }
  }

  function commit(b: Book, plan: ReturnType<typeof draft>) {
    for (const sell of plan.sells) {
      pending.push(sell);
      b.sales += sell.gross;
      b.sellFees += sell.fee;
      shortfall[sell.ticker] += sell.gross;
    }
    b.cash = plan.cash;
    if (plan.level > 0)
      limited.push({
        walletId: b.id,
        currency: b.currency,
        availableAmount: fromMinor(b.cash, b.currency),
      });
    for (const buy of plan.buys) {
      pending.push(buy);
      shortfall[buy.ticker] -= buy.gross;
    }
  }

  for (const b of planned) planWallet(b);

  /** Holdings still above target whose sale money would have had nowhere to go in their wallet. */
  const aboveTarget = [...books.values()]
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    .flatMap((b) =>
      tickers
        .filter(
          (t) =>
            b.holds.get(t)! > 0 &&
            shortfall[t] < 0 &&
            !skipped.some((s) => s.walletId === b.id && s.ticker === t),
        )
        .map((ticker) => ({ walletId: b.id, ticker })),
    );

  /**
   * Trades are grouped by wallet, because money cannot move between wallets. The wallet whose
   * trades together close the most distance to target comes first; ties go to the larger home total,
   * then the wallet id. Within a wallet each step places the eligible trade that most reduces the
   * squared distance (holdings in home value). A buy is eligible once the wallet's start amount plus
   * sales already placed covers gross plus fee; sells always are. Ties: larger amount, sells before
   * buys, then ticker (only between otherwise identical trades, so the sequence of amounts never
   * depends on names or input order).
   */
  function orderTrades(all: Pending[]): Pending[] {
    const gap = new Map(startingGap);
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
      const mine = all.filter((t) => t.walletId === b.id);
      return {
        id: b.id,
        mine,
        closes: mine.reduce((sum, t) => sum + reduction(t), 0),
        homeTotal: mine.reduce((sum, t) => sum + homeGross(t), 0),
      };
    });
    groups.sort(
      (x, y) =>
        (near(x.closes, y.closes) ? 0 : y.closes - x.closes) ||
        (near(x.homeTotal, y.homeTotal) ? 0 : y.homeTotal - x.homeTotal) ||
        text(x.id, y.id),
    );
    const ordered: Pending[] = [];
    for (const group of groups) {
      let balance = books.get(group.id)!.start;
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
    const trades: Trade[] = [];
    const stepIn = new Map<string, number>();
    for (const order of orderTrades(pending)) {
      stepIn.set(order.walletId, (stepIn.get(order.walletId) ?? 0) + 1);
      const b = books.get(order.walletId)!;
      const { ticker, gross, fee, side } = order;
      const step = stepIn.get(order.walletId)!;
      if (side === "sell") {
        trades.push({
          walletId: b.id,
          step,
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
        walletId: b.id,
        step,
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
    const walletTotals = input.wallets.map((w): WalletTotals => {
      const b = books.get(w.id)!;
      const m = (minor: number) => fromMinor(minor, b.currency);
      fees += home(b.sellFees + b.buyFees, b.currency);
      cashIn += home(b.start, b.currency);
      residual += home(b.cash, b.currency);
      netSales += home(b.sales - b.sellFees, b.currency);
      bySales += home(b.fundedBySales, b.currency);
      return {
        id: b.id,
        name: b.name,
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
      aboveTarget,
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
          homeRounded(home(targetMinor[ticker], currencyOf.get(ticker)!)),
        ]),
      ),
      estimateOnly: true,
    };
  }
}
