export class HrpDegenerateError extends Error {
  constructor() {
    super("Return history is degenerate: a series is too close to constant to correlate");
    this.name = "HrpDegenerateError";
  }
}

export type HrpMerge = { left: string[]; right: string[]; distance: number };
export type HrpSplit = { left: string[]; right: string[]; leftShare: number };
export type HrpDetails = {
  weights: Record<string, number>;
  /** Single-linkage leaf order; the allocation bisects this order. */
  order: string[];
  /** Cluster joins from closest to furthest, at distance sqrt((1 - correlation) / 2). */
  merges: HrpMerge[];
  /** Each bisection of the order, parents before children. */
  splits: HrpSplit[];
};

/** Allocates validated, aligned return observations without transaction fees. */
export function optimiseHrp(returns: Record<string, readonly number[]>): Record<string, number> {
  return hrpDetails(returns).weights;
}

/** The allocation with the cluster order, joins and splits that produced it. */
export function hrpDetails(returns: Record<string, readonly number[]>): HrpDetails {
  const names = Object.keys(returns);
  if (!names.length) throw new Error("No return history supplied");
  const n = names.length;
  const observations = returns[names[0]].length;
  if (
    observations < 2 ||
    names.some(
      (name) =>
        returns[name].length !== observations ||
        returns[name].some((value) => !Number.isFinite(value)),
    )
  )
    throw new Error("Return history must have matching finite observations");
  if (n === 1) return { weights: { [names[0]]: 1 }, order: [names[0]], merges: [], splits: [] };

  const means = names.map(
    (name) => returns[name].reduce((sum, value) => sum + value, 0) / observations,
  );
  const covariance = names.map((a, i) =>
    names.map(
      (b, j) =>
        returns[a].reduce(
          (sum, value, k) => sum + (value - means[i]) * (returns[b][k] - means[j]),
          0,
        ) /
        (observations - 1),
    ),
  );
  if (covariance.some((row, i) => !Number.isFinite(row[i]) || row[i] <= 0)) {
    throw new Error("Return variance must be positive and finite");
  }
  const factor = covariance.map(() => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      const correlation = covariance[i][j] / Math.sqrt(covariance[i][i] * covariance[j][j]);
      let value = correlation;
      for (let k = 0; k < j; k++) value -= factor[i][k] * factor[j][k];
      if (i === j) {
        if (!Number.isFinite(value) || value <= 1e-12)
          throw new Error("Return history is degenerate");
        factor[i][j] = Math.sqrt(value);
      } else factor[i][j] = value / factor[j][j];
    }
  }
  // Match pandas' online correlation, including its behavior at floating-point ties.
  const distance = covariance.map((row, i) =>
    row.map((_, j) => {
      let meanX = 0,
        meanY = 0,
        sumX = 0,
        sumY = 0,
        product = 0;
      for (let k = 0; k < observations; k++) {
        const x = returns[names[Math.max(i, j)]][k];
        const y = returns[names[Math.min(i, j)]][k];
        const dx = x - meanX;
        const dy = y - meanY;
        meanX += dx / (k + 1);
        meanY += dy / (k + 1);
        sumX += dx * (x - meanX);
        sumY += dy * (y - meanY);
        product += (x - meanX) * dy;
      }
      const correlation = product / Math.sqrt(sumX * sumY);
      if (!Number.isFinite(correlation)) throw new HrpDegenerateError();
      return Math.sqrt(Math.max(0, Math.min(1, (1 - correlation) / 2)));
    }),
  );

  // SciPy single linkage orders equal-distance edges through its spanning tree.
  const visited = Array(n).fill(false);
  const nearest = Array(n).fill(Infinity);
  const edges: { x: number; y: number; distance: number }[] = [];
  let x = 0;
  for (let k = 0; k < n - 1; k++) {
    visited[x] = true;
    let y = -1;
    let closest = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i]) {
        nearest[i] = Math.min(nearest[i], distance[x][i]);
        if (nearest[i] < closest) {
          closest = nearest[i];
          y = i;
        }
      }
    }
    edges.push({ x, y, distance: closest });
    x = y;
  }
  edges.sort((a, b) => a.distance - b.distance);
  const parent = Array.from({ length: 2 * n - 1 }, (_, i) => i);
  const leaves = names.map((_, i) => [i]);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i];
    return i;
  };
  const merges: HrpMerge[] = [];
  const named = (group: number[]) => group.map((i) => names[i]);
  for (const [k, edge] of edges.entries()) {
    const a = root(edge.x);
    const b = root(edge.y);
    const left = leaves[Math.min(a, b)];
    const right = leaves[Math.max(a, b)];
    merges.push({ left: named(left), right: named(right), distance: edge.distance });
    leaves.push([...left, ...right]);
    parent[a] = parent[b] = n + k;
  }

  const weights = names.map(() => 1);
  const variance = (group: number[]) => {
    const inverse = group.map((i) => 1 / covariance[i][i]);
    const total = inverse.reduce((sum, value) => sum + value, 0);
    return group.reduce(
      (sum, i, a) =>
        sum +
        group.reduce(
          (inner, j, b) => inner + (inverse[a] * inverse[b] * covariance[i][j]) / (total * total),
          0,
        ),
      0,
    );
  };
  const splits: HrpSplit[] = [];
  const allocate = (group: number[]) => {
    if (group.length < 2) return;
    const left = group.slice(0, Math.floor(group.length / 2));
    const right = group.slice(Math.floor(group.length / 2));
    const leftVariance = variance(left);
    const rightVariance = variance(right);
    const leftWeight = rightVariance / (leftVariance + rightVariance);
    splits.push({ left: named(left), right: named(right), leftShare: leftWeight });
    for (const i of left) weights[i] *= leftWeight;
    for (const i of right) weights[i] *= 1 - leftWeight;
    allocate(left);
    allocate(right);
  };
  allocate(leaves[2 * n - 2]);
  return {
    weights: Object.fromEntries(names.map((name, i) => [name, weights[i]])),
    order: named(leaves[2 * n - 2]),
    merges,
    splits,
  };
}
