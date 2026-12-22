import { FeeUnavailableError, type FeeOrder, type FeeSchedule } from "./fees/fee-schedule.ts";
import { fromMinor, minorDigits, toMinor } from "./fees/money.ts";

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
  allowConversion?: boolean;
  /** Percentage of the converted amount, charged on top in the paying currency. */
  conversionFeePercent?: number;
};

export type Trade = {
  ticker: string;
  currency: string;
  side: "buy" | "sell";
  /** Gross value of the recommended trade, in the holding's currency. */
  grossAmount: number;
  estimatedFeeAmount: number;
  /** Buys are negative cash impact; sells are net proceeds. */
  cashImpactAmount: number;
  /** Part of a buy's cost (gross plus fee) paid from the wallet (with converted money); zero for sells. */
  fundedByCashAmount: number;
  /** Part of a buy's cost paid from net proceeds of planned sales; zero for sells. */
  fundedBySalesAmount: number;
};

export type Conversion = {
  kind: "convert";
  from: string;
  to: string;
  fromAmount: number;
  toAmount: number;
  /** Units of `from` paid for one unit of `to`. */
  rate: number;
  /** Charged in `from`, on top of `fromAmount`. */
  fee: number;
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
  convertedInAmount: number;
  convertedOutAmount: number;
  conversionFeesAmount: number;
  residualAmount: number;
};

/** Plan-wide figures are in the home currency. */
export type TradePlan = {
  trades: Trade[];
  conversions: Conversion[];
  skipped: SkippedTrade[];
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
  inMinor: number;
  outMinor: number;
  conversionFees: number;
  fundedBySales: number;
  needs: { ticker: string; amount: number }[];
};

/**
 * Rebalances current marked values toward HRP weights, one wallet per currency.
 * Fees are charged only on generated trades, never on the historical return series.
 */
export function planTrades(input: TradePlanInput): TradePlan {
  const { homeCurrency, fxRates } = input;
  const conversionFee = input.conversionFeePercent ?? 0;
  validateMoney(conversionFee, "Conversion fee");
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
        inMinor: 0,
        outMinor: 0,
        conversionFees: 0,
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
  const conversions: Conversion[] = [];
  if (input.allowConversion) {
    const need = (b: Book) => b.needs.reduce((sum, n) => sum + buyCost(b, n.ticker, n.amount), 0);
    const short = [...books.values()].filter((b) => need(b) > b.cash).sort(byCurrency);
    const spareOf = (b: Book) => b.cash - need(b);
    for (const target of short) {
      const donors = [...books.values()]
        .filter((d) => d !== target && spareOf(d) > 0)
        .sort((a, b) => home(spareOf(b), b.currency) - home(spareOf(a), a.currency));
      for (const donor of donors) {
        const shortfall = need(target) - target.cash;
        if (shortfall <= 0) break;
        const rate = target.rate / donor.rate;
        const feeOn = (from: number) => Math.round((from * conversionFee) / 100);
        const receive = (from: number) =>
          Math.floor(
            (fromMinor(from, donor.currency) / rate) * 10 ** minorDigits(target.currency) + 1e-9,
          );
        const spare = spareOf(donor);
        let from = Math.ceil(
          (fromMinor(shortfall, target.currency) * rate) * 10 ** minorDigits(donor.currency) - 1e-9,
        );
        while (receive(from) < shortfall) from++;
        if (from + feeOn(from) > spare) {
          from = Math.floor((spare * 100) / (100 + conversionFee));
          while (from > 0 && from + feeOn(from) > spare) from--;
        }
        const toMinorAmount = receive(from);
        if (from <= 0 || toMinorAmount <= 0) continue;
        const fee = feeOn(from);
        donor.cash -= from + fee;
        donor.outMinor += from;
        donor.conversionFees += fee;
        target.cash += toMinorAmount;
        target.ownCash += toMinorAmount;
        target.inMinor += toMinorAmount;
        conversions.push({
          kind: "convert",
          from: donor.currency,
          to: target.currency,
          fromAmount: fromMinor(from, donor.currency),
          toAmount: fromMinor(toMinorAmount, target.currency),
          rate,
          fee: fromMinor(fee, donor.currency),
        });
      }
    }
  }
  return finish();

  function finish(): TradePlan {
    const trades: Trade[] = sells.map((s) => ({
      ticker: s.ticker,
      currency: s.currency,
      side: "sell",
      grossAmount: fromMinor(s.gross, s.currency),
      estimatedFeeAmount: fromMinor(s.fee, s.currency),
      cashImpactAmount: fromMinor(s.gross - s.fee, s.currency),
      fundedByCashAmount: 0,
      fundedBySalesAmount: 0,
    }));
    const buys = [...books.values()]
      .flatMap((b) => b.needs.map((n) => ({ b, ...n })))
      .sort((x, y) => (x.ticker < y.ticker ? -1 : 1));
    for (const { b, ticker, amount } of buys) {
      // Binary search prevents a fee-inclusive purchase from exceeding the wallet.
      let low = 0,
        high = Math.min(amount, b.cash);
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (buyCost(b, ticker, mid) <= b.cash) low = mid;
        else high = mid - 1;
      }
      if (low <= 0) continue;
      const cost = buyCost(b, ticker, low);
      const fee = cost - low;
      const fromCash = Math.min(cost, b.ownCash);
      b.ownCash -= fromCash;
      b.fundedBySales += cost - fromCash;
      b.cash -= cost;
      b.purchases += low;
      b.buyFees += fee;
      trades.push({
        ticker,
        currency: b.currency,
        side: "buy",
        grossAmount: fromMinor(low, b.currency),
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
      fees += home(b.sellFees + b.buyFees + b.conversionFees, b.currency);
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
        convertedInAmount: m(b.inMinor),
        convertedOutAmount: m(b.outMinor),
        conversionFeesAmount: m(b.conversionFees),
        residualAmount: m(b.cash),
      };
    });
    return {
      trades,
      conversions,
      skipped,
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

const byCurrency = (a: { currency: string }, b: { currency: string }) =>
  a.currency < b.currency ? -1 : 1;
