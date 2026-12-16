import assert from "node:assert/strict";
import test from "node:test";
import {
  NEAR_DUPLICATE_CORRELATION,
  SESSIONS_PER_YEAR,
  buildRisk,
  correlatedPairs,
  covariance,
  portfolioVolatility,
  riskShares,
} from "../src/risk.ts";

const close = (actual: number, expected: number, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

const a = [0.01, -0.01, 0.01, -0.01];
const double = a.map((value) => value * 2);
const orthogonal = [0.01, 0.01, -0.01, -0.01];

test("sample covariance matches hand values", () => {
  // Sum of squares 4e-4 over n - 1 = 3.
  const matrix = covariance([a, double]);
  close(matrix[0][0], 4e-4 / 3);
  close(matrix[1][1], 16e-4 / 3);
  close(matrix[0][1], 8e-4 / 3);
  close(matrix[1][0], 8e-4 / 3);
});

test("variances use n - 1 (sample estimator)", () => {
  const returns = { A: [0.01, -0.02, 0.03, 0.0], B: [0.02, -0.01, 0.0, 0.01] };
  const matrix = covariance([returns.A, returns.B]);
  const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const sampleVariance = (x: number[]) =>
    x.reduce((s, v) => s + (v - mean(x)) ** 2, 0) / (x.length - 1);
  close(matrix[0][0], sampleVariance(returns.A));
  close(matrix[1][1], sampleVariance(returns.B));
});

test("two perfectly correlated assets: volatility is the weighted volatility", () => {
  const matrix = covariance([a, double]);
  // Daily variance 0.25 * (4 + 16 + 2 * 8) * 1e-4 / 3 = 3e-4.
  close(portfolioVolatility(matrix, [0.5, 0.5]), Math.sqrt(3e-4 * SESSIONS_PER_YEAR));
  // Variance shares are 1/3 and 2/3 (volatility ratio 1:2, equal weights).
  const shares = riskShares(matrix, [0.5, 0.5]);
  close(shares[0], 1 / 3);
  close(shares[1], 2 / 3);
  const pairs = correlatedPairs(["A", "B"], matrix);
  assert.equal(pairs.length, 1);
  close(pairs[0].correlation, 1);
});

test("uncorrelated assets of equal volatility: shares follow squared weights", () => {
  const matrix = covariance([a, orthogonal]);
  assert.deepEqual(
    riskShares(matrix, [0.5, 0.5]).map((share) => Number(share.toFixed(9))),
    [0.5, 0.5],
  );
  const [first, second] = riskShares(matrix, [0.8, 0.2]);
  close(first, 0.64 / 0.68);
  close(second, 0.04 / 0.68);
  close(first + second, 1);
  assert.deepEqual(correlatedPairs(["A", "B"], matrix), []);
});

test("weights are renormalised for volatility", () => {
  const matrix = covariance([a, orthogonal]);
  close(portfolioVolatility(matrix, [2, 2]), portfolioVolatility(matrix, [0.5, 0.5]));
});

test("a single asset carries all the risk and has no pairs", () => {
  const risk = buildRisk({ A: a }, { A: 1 }, { A: 500 });
  assert.deepEqual(risk.rows, [{ ticker: "A", weight: 1, riskShare: 1 }]);
  close(risk.volatility.target, Math.sqrt((4e-4 / 3) * SESSIONS_PER_YEAR));
  close(risk.volatility.current!, risk.volatility.target);
  assert.deepEqual(risk.pairs, []);
});

test("a zero-variance series gives zero shares and no pairs instead of NaN", () => {
  const flat = [0.001, 0.001, 0.001, 0.001];
  const matrix = covariance([flat, flat]);
  assert.deepEqual(riskShares(matrix, [0.5, 0.5]), [0, 0]);
  assert.equal(portfolioVolatility(matrix, [0.5, 0.5]), 0);
  assert.deepEqual(correlatedPairs(["A", "B"], matrix), []);
  const mixed = buildRisk({ A: a, B: flat }, { A: 0.5, B: 0.5 }, { A: 1, B: 1 });
  assert.ok(mixed.rows.every((row) => Number.isFinite(row.riskShare)));
  close(mixed.rows[0].riskShare, 1);
  assert.deepEqual(mixed.pairs, []);
});

test("the threshold is inclusive, ranked and named once", () => {
  assert.equal(NEAR_DUPLICATE_CORRELATION, 0.8);
  const matrix = [
    [1, 0.8, 0.95],
    [0.8, 1, 0.5],
    [0.95, 0.5, 1],
  ];
  assert.deepEqual(
    correlatedPairs(["A", "B", "C"], matrix).map(({ a, b }) => `${a}${b}`),
    ["AC", "AB"],
  );
});

test("buildRisk sorts by risk share and handles holdings with no value", () => {
  const risk = buildRisk(
    { A: a, B: double, C: orthogonal },
    { A: 0.3, B: 0.3, C: 0.4 },
    { A: 0, B: 0, C: 0 },
  );
  assert.equal(risk.volatility.current, null);
  // Unit variance 1 for A, 4 for B, covariance 2, C orthogonal: contributions 0.27, 0.54, 0.16 over 0.97.
  assert.deepEqual(
    risk.rows.map((row) => row.ticker),
    ["B", "A", "C"],
  );
  close(risk.rows[0].riskShare, 0.54 / 0.97);
  close(
    risk.rows.reduce((sum, row) => sum + row.riskShare, 0),
    1,
  );
});
