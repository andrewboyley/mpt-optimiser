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
