import assert from "node:assert/strict";
import test from "node:test";
import {
  buildChartData,
  contrast,
  correlationTone,
  luminance,
  correlationMatrix,
  dendrogramLinks,
  niceTicks,
  rankedPairs,
  portfolioReturns,
  rebase,
  rollingVolatility,
} from "../src/charts-data.ts";
import { hrpDetails } from "../src/hrp.ts";
import { SESSIONS_PER_YEAR } from "../src/risk.ts";

const close = (a: number, b: number, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("rebase starts at 100 and scales proportionally", () => {
  const out = rebase([50, 55, 25]);
  assert.equal(out[0], 100);
  close(out[1], 110);
  close(out[2], 50);
});

test("rolling volatility has n - window + 1 points and matches a known case", () => {
  const out = rollingVolatility([0.01, -0.01, 0.01, -0.01], 2);
  assert.equal(out.length, 3);
  // Two values +-0.01: sample variance 2 * 0.01^2.
  close(out[0], Math.sqrt(0.0002 * SESSIONS_PER_YEAR));
  assert.deepEqual(rollingVolatility([0.01], 2), []);
});

test("portfolio returns renormalise weights", () => {
  const r = { A: [0.1, 0], B: [0, 0.2] };
  const out = portfolioReturns(["A", "B"], r, { A: 1, B: 3 });
  close(out[0], 0.025);
  close(out[1], 0.15);
});

test("correlation matrix is symmetric with a unit diagonal and exact for known pairs", () => {
  const m = correlationMatrix([
    [1, 2, 3, 4],
    [2, 4, 6, 8.5],
    [4, 3, 2, 1],
  ]);
  for (let i = 0; i < 3; i++) {
    assert.equal(m[i][i], 1);
    for (let j = 0; j < 3; j++) assert.equal(m[i][j], m[j][i]);
  }
  assert.ok(m[0][1] > 0.99);
  close(m[0][2], -1);
});

const days = 80;
const wave = (phase: number, bias = 0) =>
  Array.from({ length: days }, (_, t) => 0.01 * Math.sin(t / 3 + phase) + bias * Math.cos(t * 1.7));
const returns = { A: wave(0), B: wave(2), C: wave(0, 0.0005) };
const prices = Object.fromEntries(
  Object.entries(returns).map(([k, r]) => [
    k,
    r.reduce((p, x) => [...p, p.at(-1)! * (1 + x)], [100]),
  ]),
);
const dates = Array.from({ length: days + 1 }, (_, i) => `d${i}`);

test("chart data is aligned to the window and ordered by HRP leaves", () => {
  const hrp = hrpDetails(returns);
  const data = buildChartData(
    { dates, prices, returns, returnDates: dates.slice(1) },
    hrp.weights,
    { A: 100, B: 0, C: 50 },
    hrp,
  );
  assert.deepEqual(data.tickers, ["A", "B", "C"]);
  for (const t of data.tickers) {
    assert.equal(data.rebased[t][0], 100);
    assert.equal(data.rebased[t].length, dates.length);
  }
  assert.equal(data.rolling.target.length, days - 60 + 1);
  assert.equal(data.rolling.current?.length, days - 60 + 1);
  assert.equal(data.rolling.dates.length, data.rolling.target.length);
  assert.equal(data.rolling.dates[0], "d60");
  assert.deepEqual([...data.correlation.order].sort(), ["A", "B", "C"]);
  assert.equal(data.correlation.matrix.length, 3);
  assert.ok(data.correlation.matrix[0].every((v) => Number.isFinite(v)));
});

test("no holdings gives no current line", () => {
  const hrp = hrpDetails(returns);
  const data = buildChartData(
    { dates, prices, returns, returnDates: dates.slice(1) },
    hrp.weights,
    {},
    hrp,
  );
  assert.equal(data.rolling.current, null);
});

test("dendrogram joins sit above their children and span every leaf", () => {
  const hrp = hrpDetails(returns);
  const { links, maxHeight } = dendrogramLinks(hrp.order, hrp.merges);
  assert.equal(links.length, 2);
  for (const l of links) assert.ok(l.h >= l.h1 && l.h >= l.h2);
  close(maxHeight, Math.max(...hrp.merges.map((m) => m.distance)));
});

test("nice ticks cover the range with round steps", () => {
  const ticks = niceTicks(87, 133, 4);
  assert.ok(ticks[0] <= 87 && ticks.at(-1)! >= 133);
  assert.deepEqual(ticks, [80, 100, 120, 140]);
});

test("ranked pairs are sorted and limited", () => {
  const pairs = rankedPairs(
    ["A", "B", "C"],
    [
      [1, 0.2, 0.9],
      [0.2, 1, -0.5],
      [0.9, -0.5, 1],
    ],
    2,
  );
  assert.deepEqual(
    pairs.map((p) => `${p.a}${p.b}`),
    ["AC", "AB"],
  );
});

test("correlation tones: white at zero, hue at the ends, lighter toward zero on both sides", () => {
  assert.equal(correlationTone(0).fill, "#ffffff");
  assert.equal(correlationTone(1).fill, "#0f62fe");
  assert.equal(correlationTone(-1).fill, "#9f1853");
  assert.equal(correlationTone(-0.5).fill, "#cf8ca9");
  assert.equal(correlationTone(0.5).fill, "#87b1ff");
  assert.equal(correlationTone(-0.5).negative, true);
  assert.equal(correlationTone(0).negative, false);
  assert.notEqual(correlationTone(-0.03).fill, correlationTone(0).fill);
  for (const sign of [1, -1]) {
    let last = Infinity;
    for (let i = 0; i <= 20; i++) {
      const l = luminance(correlationTone((sign * i) / 20).fill);
      assert.ok(l < last || i === 0, "luminance falls as |r| grows");
      last = l;
    }
  }
});

test("printed text keeps 7:1 on its tone or white chip, every step each side", () => {
  for (let i = -20; i <= 20; i++) {
    const tone = correlationTone(i / 20);
    const ratio = contrast(tone.chip ? "#ffffff" : tone.fill, tone.text);
    assert.ok(ratio >= 7, `${i / 20}: ${ratio}`);
  }
});
