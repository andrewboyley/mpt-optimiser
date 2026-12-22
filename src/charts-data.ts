import type { HrpMerge } from "./hrp.ts";

/** Observations in the rolling volatility window. */
export const ROLLING_WINDOW = 60;

export type ChartInput = {
  dates: string[];
  prices: Record<string, number[]>;
  returns: Record<string, number[]>;
  returnDates: string[];
  periodsPerYear: number;
};

export type ChartData = {
  tickers: string[];
  /** Window start (the boundary session) then every return date. */
  dates: string[];
  /** Each ticker's price rebased to 100 on the first date. */
  rebased: Record<string, number[]>;
  /** Annualised volatility of a fixed-weight portfolio over the trailing window; current is null without holdings. */
  rolling: {
    window: number;
    dates: string[];
    current: number[] | null;
    target: number[];
  };
  /** Pearson correlations with tickers in HRP leaf order. */
  correlation: { order: string[]; matrix: number[][]; merges: HrpMerge[] };
};

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export function rebase(prices: readonly number[]): number[] {
  return prices.map((price) => (price / prices[0]) * 100);
}

/** Daily return of a portfolio held at fixed weights, renormalised to one. */
export function portfolioReturns(
  names: readonly string[],
  returns: Record<string, readonly number[]>,
  weights: Record<string, number>,
): number[] {
  const total = names.reduce((sum, name) => sum + (weights[name] ?? 0), 0);
  return returns[names[0]].map((_, t) =>
    names.reduce((sum, name) => sum + ((weights[name] ?? 0) / total) * returns[name][t], 0),
  );
}

/** Annualised sample volatility of each full trailing window; empty when the series is shorter. */
export function rollingVolatility(
  series: readonly number[],
  window: number,
  periodsPerYear: number,
): number[] {
  const out: number[] = [];
  for (let end = window; end <= series.length; end++) {
    const slice = series.slice(end - window, end);
    const m = mean(slice);
    const variance = slice.reduce((sum, v) => sum + (v - m) ** 2, 0) / (window - 1);
    out.push(Math.sqrt(variance * periodsPerYear));
  }
  return out;
}

export function correlationMatrix(series: readonly (readonly number[])[]): number[][] {
  const means = series.map(mean);
  const spread = series.map((s, i) => Math.sqrt(s.reduce((a, v) => a + (v - means[i]) ** 2, 0)));
  return series.map((a, i) =>
    series.map((b, j) => {
      if (i === j) return 1;
      const sum = a.reduce((acc, v, k) => acc + (v - means[i]) * (b[k] - means[j]), 0);
      return Math.max(-1, Math.min(1, sum / (spread[i] * spread[j])));
    }),
  );
}

export function buildChartData(
  aligned: ChartInput,
  targetWeights: Record<string, number>,
  holdings: Record<string, number>,
  hrp: { order: string[]; merges: HrpMerge[] },
): ChartData {
  const tickers = Object.keys(aligned.returns);
  const hasHoldings = tickers.some((name) => (holdings[name] ?? 0) > 0);
  const volatility = (weights: Record<string, number>) =>
    rollingVolatility(
      portfolioReturns(tickers, aligned.returns, weights),
      ROLLING_WINDOW,
      aligned.periodsPerYear,
    );
  return {
    tickers,
    dates: aligned.dates,
    rebased: Object.fromEntries(tickers.map((name) => [name, rebase(aligned.prices[name])])),
    rolling: {
      window: ROLLING_WINDOW,
      dates: aligned.returnDates.slice(ROLLING_WINDOW - 1),
      current: hasHoldings ? volatility(holdings) : null,
      target: volatility(targetWeights),
    },
    correlation: {
      order: hrp.order,
      matrix: correlationMatrix(hrp.order.map((name) => aligned.returns[name])),
      merges: hrp.merges,
    },
  };
}

export type DendrogramLink = {
  x1: number;
  h1: number;
  x2: number;
  h2: number;
  h: number;
};

/** U-shaped joins: x is the leaf position in `order`, heights are join distances. */
export function dendrogramLinks(
  order: readonly string[],
  merges: readonly HrpMerge[],
): { links: DendrogramLink[]; maxHeight: number } {
  const nodes = new Map<string, { x: number; h: number }>(
    order.map((name, i) => [name, { x: i, h: 0 }]),
  );
  const key = (leaves: readonly string[]) => [...leaves].sort().join("\u0000");
  const links = merges.map(({ left, right, distance }) => {
    const a = nodes.get(key(left))!;
    const b = nodes.get(key(right))!;
    nodes.set(key([...left, ...right]), { x: (a.x + b.x) / 2, h: distance });
    return { x1: a.x, h1: a.h, x2: b.x, h2: b.h, h: distance };
  });
  return { links, maxHeight: Math.max(1e-9, ...merges.map((m) => m.distance)) };
}

/** Round axis ticks covering [min, max] with about `count` steps. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, k) => +((first + k) * step).toPrecision(12));
}

export type RankedPair = { a: string; b: string; correlation: number };

/** Highest-correlation pairs first, from the lower triangle of the matrix. */
export function rankedPairs(
  order: readonly string[],
  matrix: number[][],
  limit: number,
): RankedPair[] {
  const pairs: RankedPair[] = [];
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++)
      pairs.push({ a: order[i], b: order[j], correlation: matrix[i][j] });
  return pairs.sort((x, y) => y.correlation - x.correlation).slice(0, limit);
}

const NEGATIVE_HUE = [159, 24, 83]; // #9f1853
const POSITIVE_HUE = [15, 98, 254]; // #0f62fe, the Carbon interactive blue
const hex = (rgb: number[]) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(colour.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Diverging scale for a correlation in [-1, 1]: white at 0, blue above, magenta below.
 * Text is black or white, whichever reads better on the tone; negatives are also hatched.
 * Mid tones where neither reaches 7:1 (AAA) print the value on a white chip instead.
 */
export function correlationTone(value: number): {
  fill: string;
  text: string;
  negative: boolean;
  chip: boolean;
} {
  const v = Math.max(-1, Math.min(1, value));
  const hue = v < 0 ? NEGATIVE_HUE : POSITIVE_HUE;
  const fill = hex(hue.map((c) => 255 + (c - 255) * Math.abs(v)));
  const text = contrast(fill, "#000000") >= contrast(fill, "#ffffff") ? "#000000" : "#ffffff";
  const chip = contrast(fill, text) < 7;
  return { fill, text: chip ? "#161616" : text, negative: v < 0, chip };
}
