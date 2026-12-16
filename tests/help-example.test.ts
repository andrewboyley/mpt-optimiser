import { test } from "node:test";
import { strict as assert } from "node:assert";
import { minimumRiskWeight, mixPoint, mixRisk } from "../src/help-diversification.ts";
import { optimiseHrp } from "../src/hrp.ts";
import {
  buildHelpExample,
  exampleReturns,
  hrpDistance,
  joinTree,
  splitNodes,
} from "../src/help-example.ts";

const assets = { riskA: 20, riskB: 16, returnA: 9, returnB: 5 };

test("perfect correlation gives the plain weighted average of risk", () => {
  assert.ok(Math.abs(mixRisk(assets, 1, 0.25) - (0.25 * 20 + 0.75 * 16)) < 1e-9);
});

test("opposite movement can cancel risk entirely", () => {
  const weight = minimumRiskWeight({ ...assets, riskA: 10, riskB: 10 }, -1);
  assert.equal(weight, 0.5);
  assert.ok(mixRisk({ ...assets, riskA: 10, riskB: 10 }, -1, weight) < 1e-9);
});

test("lower correlation removes more risk at the lowest-risk mix", () => {
  const removed = (rho: number) => {
    const p = mixPoint(assets, rho, minimumRiskWeight(assets, rho));
    return p.averagedRisk - p.risk;
  };
  assert.ok(removed(-0.5) > removed(0.2) && removed(0.2) > removed(0.9) && removed(1) < 1e-9);
});

test("a very correlated pair is best held entirely in the calmer asset", () => {
  assert.equal(minimumRiskWeight(assets, 0.95), 0);
});

test("the example is deterministic and its weights come from optimiseHrp", () => {
  const first = buildHelpExample();
  assert.deepEqual(first.hrp.weights, buildHelpExample().hrp.weights);
  assert.deepEqual(first.hrp.weights, optimiseHrp(exampleReturns()));
  const total = Object.values(first.hrp.weights).reduce((s, w) => s + w, 0);
  assert.ok(Math.abs(total - 1) < 1e-12);
});

test("tree, splits and trades agree with the weights", () => {
  const { hrp, plan, correlation, tickers } = buildHelpExample();
  const nodes = splitNodes(joinTree(hrp.order, hrp.splits), hrp.order);
  for (const node of nodes.filter((n) => n.leaf))
    assert.ok(Math.abs(node.share - hrp.weights[node.leaf!]) < 1e-12);
  const [first] = hrp.merges;
  const a = tickers.indexOf(first.left[0] as never);
  const b = tickers.indexOf(first.right[0] as never);
  assert.ok(Math.abs(first.distance - hrpDistance(correlation[a][b])) < 1e-9);
  assert.ok(
    plan.trades.some((t) => t.side === "sell") && plan.trades.some((t) => t.side === "buy"),
  );
});

import { lowestRiskMix } from "../src/help-diversification.ts";
import { hrpDetails } from "../src/hrp.ts";

test("lowest-risk mix at correlation -1, 0, 0.8 and 1", () => {
  const atMinusOne = lowestRiskMix(assets, -1);
  assert.ok(atMinusOne.risk < 1e-6 && atMinusOne.helps);
  assert.ok(Math.abs(atMinusOne.weightA - 16 / 36) < 1e-9);
  const atZero = lowestRiskMix(assets, 0);
  assert.ok(atZero.helps && atZero.removed > 3 && atZero.weightA > 0 && atZero.weightA < 1);
  for (const rho of [0.8, 1]) {
    const mix = lowestRiskMix(assets, rho);
    assert.equal(mix.weightA, 0, `all in the calmer asset at ${rho}`);
    assert.equal(mix.helps, false, `mixing does not help at ${rho}`);
  }
});

/** Four assets built from one shared driver plus small noise; deterministic. */
const driver = [0.02, -0.01, 0.03, -0.02, 0.01, -0.03, 0.025, -0.015, 0.005, -0.005];
const noise = {
  A: [0.02, -0.01, -0.02, 0.015, 0.01, -0.015, 0.005, -0.02, 0.02, -0.01],
  B: [0.01, 0.02, -0.015, -0.01, 0.015, 0.005, -0.02, 0.01, -0.005, 0.02],
  C: [0.002, -0.003, 0.001, 0.003, -0.002, 0.001, -0.001, 0.002, -0.003, 0.001],
  D: [-0.001, 0.002, -0.003, 0.001, 0.003, -0.002, 0.002, -0.001, 0.001, -0.002],
};
const four = {
  A: driver.map((x, i) => 0.3 * x + noise.A[i]),
  B: driver.map((x, i) => 0.6 * x + noise.B[i] * 0.5),
  C: driver.map((x, i) => x + noise.C[i]),
  D: driver.map((x, i) => x + noise.D[i]),
};

test("the order halving can cut across the cluster tree", () => {
  const { merges, splits, order } = hrpDetails(four);
  const last = merges[merges.length - 1];
  // Tree: C,D join first, then B, then A last, so the final tree join is A | B,C,D.
  assert.deepEqual([last.left.join(), last.right.join()], ["A", "B,C,D"]);
  // The app halves the ordered list instead: A,B | C,D.
  assert.deepEqual([splits[0].left.join(), splits[0].right.join()], ["A,B", "C,D"]);
  assert.deepEqual([...splits[0].left, ...splits[0].right], order);
});

test("every split in the example halves its ordered group", () => {
  const { hrp } = buildHelpExample();
  for (const split of hrp.splits)
    assert.equal(split.left.length, Math.floor((split.left.length + split.right.length) / 2));
});
