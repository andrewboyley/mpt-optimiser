export type TwoAssets = { riskA: number; riskB: number; returnA: number; returnB: number };
export type MixPoint = {
  weightA: number;
  risk: number;
  expectedReturn: number;
  averagedRisk: number;
};

/** Risk (standard deviation) of holding `weightA` in asset A and the rest in asset B. */
export function mixRisk({ riskA, riskB }: TwoAssets, correlation: number, weightA: number) {
  const weightB = 1 - weightA;
  const variance =
    (weightA * riskA) ** 2 +
    (weightB * riskB) ** 2 +
    2 * weightA * weightB * correlation * riskA * riskB;
  return Math.sqrt(Math.max(0, variance));
}

export function mixPoint(assets: TwoAssets, correlation: number, weightA: number): MixPoint {
  return {
    weightA,
    risk: mixRisk(assets, correlation, weightA),
    expectedReturn: weightA * assets.returnA + (1 - weightA) * assets.returnB,
    // Perfectly correlated assets: risk is the plain weighted average.
    averagedRisk: weightA * assets.riskA + (1 - weightA) * assets.riskB,
  };
}

export const mixCurve = (assets: TwoAssets, correlation: number, steps = 50): MixPoint[] =>
  Array.from({ length: steps + 1 }, (_, i) => mixPoint(assets, correlation, i / steps));

/** Weight in A with the lowest risk, limited to 0..1 (no short positions). */
export function minimumRiskWeight({ riskA, riskB }: TwoAssets, correlation: number) {
  const covariance = correlation * riskA * riskB;
  const denominator = riskA ** 2 + riskB ** 2 - 2 * covariance;
  if (denominator <= 0) return riskA <= riskB ? 1 : 0;
  return Math.min(1, Math.max(0, (riskB ** 2 - covariance) / denominator));
}
