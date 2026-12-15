import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { HrpDegenerateError, optimiseHrp } from "../src/hrp.ts";

const reference = JSON.parse(
  readFileSync(new URL("./hrp_reference.json", import.meta.url), "utf8"),
);

test("one asset with validated returns receives all the weight", () => {
  assert.deepEqual(optimiseHrp({ ETF: [0.01, -0.02, 0.03] }), { ETF: 1 });
});

test("multi-asset allocation matches pinned Python HRP", () => {
  const { returns, weights } = reference.multi;
  const actual = optimiseHrp(returns);
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(weights).sort());
  for (const name of Object.keys(weights)) {
    assert.ok(Math.abs(actual[name] - weights[name]) < 1e-10, name);
  }
});

test("degenerate or malformed returns cannot produce an allocation", () => {
  for (const input of [
    {},
    { A: [] },
    { A: [0.01, NaN] },
    { A: [0.01, 0.01], B: [0.02, 0.03] },
    { A: [0.01, 0.02], B: [0.01] },
    { A: [0.01, 0.02, -0.01], B: [0.01, 0.02, -0.01] },
  ]) {
    assert.throws(() => optimiseHrp(input), /returns|variance|history/i);
  }
});

test("tied distances match the pinned Python allocation deterministically", () => {
  const { returns, weights } = reference.ties;
  const actual = optimiseHrp(returns);
  for (const name of Object.keys(weights)) {
    assert.ok(Math.abs(actual[name] - weights[name]) < 1e-10, name);
  }
  assert.deepEqual(optimiseHrp(returns), actual);
  assert.ok(Math.abs(Object.values(actual).reduce((sum, weight) => sum + weight, 0) - 1) < 1e-12);
});

test("optimisation leaves the supplied historical returns unchanged", () => {
  const returns = structuredClone(reference.multi.returns);
  const original = structuredClone(returns);
  const weights = optimiseHrp(returns);
  assert.deepEqual(returns, original);
  assert.ok(Object.values(weights).every((weight) => Number.isFinite(weight) && weight >= 0));
  assert.ok(Math.abs(Object.values(weights).reduce((sum, weight) => sum + weight, 0) - 1) < 1e-12);
});

test("asset permutations and near ties match pinned Python returns-based HRP", () => {
  for (const [name, fixture] of Object.entries(reference)) {
    if (!/^(permutation|near|multi_order|five_order|five_near)_/.test(name)) continue;
    const { returns, weights } = fixture as {
      returns: Record<string, number[]>;
      weights: Record<string, number>;
    };
    const actual = optimiseHrp(returns);
    for (const asset of Object.keys(weights)) {
      assert.ok(Math.abs(actual[asset] - weights[asset]) < 1e-10, `${name}: ${asset}`);
    }
  }
});

test("five-asset tied clustering matches pinned Python HRP", () => {
  const { returns, weights } = reference.five_asset_tie;
  const actual = optimiseHrp(returns);
  for (const name of Object.keys(weights)) {
    assert.ok(Math.abs(actual[name] - weights[name]) < 1e-10, name);
  }
});

test("a near-constant series is a typed degenerate error, not a TypeError", () => {
  const a = Array.from({ length: 30 }, (_, i) => Math.sin(i) / 50);
  const constant = a.map(() => 0.001);
  assert.throws(() => optimiseHrp({ A: a, B: constant }), HrpDegenerateError);
});
