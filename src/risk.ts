/** Pairs with a correlation at or above this are listed as near duplicates. */
export const NEAR_DUPLICATE_CORRELATION = 0.8;

export type RiskRow = { ticker: string; weight: number; riskShare: number };
export type CorrelatedPair = { a: string; b: string; correlation: number };
export type Risk = {
  /** Target weights and each ticker's share of target-portfolio variance, largest share first. */
  rows: RiskRow[];
  /** Annualised, from the same daily returns; current is null when no holding has value. */
  volatility: { current: number | null; target: number };
  /** Pairs at or above NEAR_DUPLICATE_CORRELATION, highest first. */
  pairs: CorrelatedPair[];
};

/** Sample covariance (n - 1), the same estimator as optimiseHrp. */
export function covariance(returns: readonly (readonly number[])[]): number[][] {
  const n = returns[0]?.length ?? 0;
  const means = returns.map((series) => series.reduce((sum, value) => sum + value, 0) / n);
  return returns.map((a, i) =>
    returns.map(
      (b, j) =>
        a.reduce((sum, value, k) => sum + (value - means[i]) * (b[k] - means[j]), 0) / (n - 1),
    ),
  );
}

const times = (matrix: number[][], weights: readonly number[]) =>
  matrix.map((row) => row.reduce((sum, value, j) => sum + value * weights[j], 0));
const variance = (matrix: number[][], weights: readonly number[]) =>
  times(matrix, weights).reduce((sum, value, i) => sum + value * weights[i], 0);

/** Annualised portfolio volatility; weights are renormalised to sum to one. */
export function portfolioVolatility(
  matrix: number[][],
  weights: readonly number[],
  periodsPerYear: number,
): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const scaled = weights.map((weight) => weight / total);
  return Math.sqrt(Math.max(0, variance(matrix, scaled)) * periodsPerYear);
}

/** Each asset's share of portfolio variance (w_i (Σw)_i / w'Σw); zeros when the variance is zero. */
export function riskShares(matrix: number[][], weights: readonly number[]): number[] {
  const total = variance(matrix, weights);
  if (!(total > 0)) return weights.map(() => 0);
  return times(matrix, weights).map((value, i) => (weights[i] * value) / total);
}

/** Pairs at or above the threshold, highest first; constant series have no correlation and are skipped. */
export function correlatedPairs(
  names: readonly string[],
  matrix: number[][],
  threshold = NEAR_DUPLICATE_CORRELATION,
): CorrelatedPair[] {
  const pairs: CorrelatedPair[] = [];
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const correlation = matrix[i][j] / Math.sqrt(matrix[i][i] * matrix[j][j]);
      if (Number.isFinite(correlation) && correlation >= threshold)
        pairs.push({ a: names[i], b: names[j], correlation });
    }
  return pairs.sort((x, y) => y.correlation - x.correlation);
}

/** Risk review from aligned daily returns, target weights and current holding values. */
export function buildRisk(
  returns: Record<string, readonly number[]>,
  targetWeights: Record<string, number>,
  holdings: Record<string, number>,
  periodsPerYear: number,
): Risk {
  const names = Object.keys(returns);
  const matrix = covariance(names.map((name) => returns[name]));
  const target = names.map((name) => targetWeights[name] ?? 0);
  const values = names.map((name) => holdings[name] ?? 0);
  const shares = riskShares(matrix, target);
  return {
    rows: names
      .map((ticker, i) => ({ ticker, weight: target[i], riskShare: shares[i] }))
      .sort((x, y) => y.riskShare - x.riskShare),
    volatility: {
      current: values.some((value) => value > 0)
        ? portfolioVolatility(matrix, values, periodsPerYear)
        : null,
      target: portfolioVolatility(matrix, target, periodsPerYear),
    },
    pairs: correlatedPairs(names, matrix),
  };
}
