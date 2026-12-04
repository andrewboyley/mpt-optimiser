/** Editable estimates for one-off trades; they are not broker quotes. */
export type FeeAssumption = {
  /** Percentage of gross trade value (for example, 0.25 means 0.25%). */
  ratePercent: number;
  /** Minimum fee per trade in ZAR. */
  minimumZar: number;
};

export type TradePlanInput = {
  holdings: Record<string, number>;
  targetWeights: Record<string, number>;
  /** Planned investment budget before net proceeds from recommended sales. */
  cashToInvest: number;
  buyFee: FeeAssumption;
  sellFee: FeeAssumption;
};

export type Trade = {
  ticker: string;
  side: "buy" | "sell";
  /** Gross value of the recommended trade, in ZAR. */
  grossZar: number;
  estimatedFeeZar: number;
  /** Buys are negative cash impact; sells are net proceeds. */
  cashImpactZar: number;
};

export type TradePlan = {
  trades: Trade[];
  totalFeesZar: number;
  cashToInvestZar: number;
  residualCashZar: number;
  targetValuesZar: Record<string, number>;
  /** Gross amounts, not guaranteed fills; review broker preview before ordering. */
  estimateOnly: true;
};

const cents = (amount: number) => {
  const value = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(value)) throw new Error("Amount exceeds the supported cent precision");
  return value;
};
const zar = (amountCents: number) => amountCents / 100;

function validateMoney(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(`${label} must be a finite non-negative amount`);
}

function validateFee(fee: FeeAssumption, label: string) {
  if (
    !fee ||
    !Number.isFinite(fee.ratePercent) ||
    fee.ratePercent < 0 ||
    !Number.isFinite(fee.minimumZar) ||
    fee.minimumZar < 0
  ) {
    throw new Error(`${label} fee assumptions must be finite and non-negative`);
  }
}

function feeCents(grossCents: number, assumption: FeeAssumption) {
  if (grossCents === 0) return 0;
  const fee = Math.max(
    cents(assumption.minimumZar),
    Math.round((grossCents * assumption.ratePercent) / 100),
  );
  if (!Number.isSafeInteger(fee))
    throw new Error("Estimated fee exceeds the supported cent precision");
  return fee;
}

/**
 * Rebalances current marked values toward HRP weights. Fees are charged only
 * on generated trades, never on the historical return series.
 */
export function planTrades(input: TradePlanInput): TradePlan {
  validateMoney(input.cashToInvest, "Cash to invest");
  validateFee(input.buyFee, "Buy");
  validateFee(input.sellFee, "Sell");

  const tickers = [
    ...new Set([...Object.keys(input.holdings), ...Object.keys(input.targetWeights)]),
  ].sort();
  let totalCents = cents(input.cashToInvest);
  for (const ticker of tickers) {
    const holding = input.holdings[ticker] ?? 0;
    validateMoney(holding, `Holding ${ticker}`);
    totalCents += cents(holding);
  }
  const weightTotal = Object.values(input.targetWeights).reduce((sum, weight) => sum + weight, 0);
  if (
    !tickers.length ||
    !Number.isFinite(weightTotal) ||
    weightTotal <= 0 ||
    Object.values(input.targetWeights).some((weight) => !Number.isFinite(weight) || weight < 0) ||
    Math.abs(weightTotal - 1) > 1e-8
  ) {
    throw new Error("Target weights must be finite, non-negative, and sum to one");
  }

  const targetValuesCents: Record<string, number> = Object.create(null);
  for (const ticker of tickers) {
    targetValuesCents[ticker] =
      ticker in input.targetWeights ? Math.round(totalCents * input.targetWeights[ticker]) : 0;
  }

  const trades: Trade[] = [];
  let cashCents = cents(input.cashToInvest);
  const sells: { ticker: string; gross: number; fee: number }[] = [];
  const needs: { ticker: string; amount: number }[] = [];

  for (const ticker of tickers) {
    const current = cents(input.holdings[ticker] ?? 0);
    const difference = targetValuesCents[ticker] - current;
    if (difference < 0) {
      const gross = Math.min(-difference, current);
      const fee = feeCents(gross, input.sellFee);
      if (fee > gross) throw new Error(`Estimated sell fee exceeds the ${ticker} trade value`);
      sells.push({ ticker, gross, fee });
      cashCents += gross - fee;
    } else if (difference > 0) needs.push({ ticker, amount: difference });
  }

  for (const sell of sells) {
    trades.push({
      ticker: sell.ticker,
      side: "sell",
      grossZar: zar(sell.gross),
      estimatedFeeZar: zar(sell.fee),
      cashImpactZar: zar(sell.gross - sell.fee),
    });
  }

  for (const need of needs) {
    // Binary search prevents a fee-inclusive purchase from exceeding cash.
    let low = 0,
      high = Math.min(need.amount, cashCents);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (mid + feeCents(mid, input.buyFee) <= cashCents) low = mid;
      else high = mid - 1;
    }
    const fee = feeCents(low, input.buyFee);
    if (low > 0) {
      cashCents -= low + fee;
      trades.push({
        ticker: need.ticker,
        side: "buy",
        grossZar: zar(low),
        estimatedFeeZar: zar(fee),
        cashImpactZar: -zar(low + fee),
      });
    }
  }

  return {
    trades,
    totalFeesZar: zar(trades.reduce((sum, trade) => sum + cents(trade.estimatedFeeZar), 0)),
    cashToInvestZar: zar(cents(input.cashToInvest)),
    residualCashZar: zar(cashCents),
    targetValuesZar: Object.fromEntries(
      tickers.map((ticker) => [ticker, zar(targetValuesCents[ticker])]),
    ),
    estimateOnly: true,
  };
}
