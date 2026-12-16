// Seeded factor-model random walks: a market factor, a second factor and noise per ticker.
// Loadings give pair correlations from about -0.2 to 0.9.
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const normal = (random) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

// [market, second factor, own noise, daily drift]
export const loadings = {
  AAA: [1.0, 0.0, 0.35, 0.0006],
  BBB: [0.9, 0.2, 0.45, 0.0004],
  CCC: [0.2, 1.0, 0.7, 0.0003],
  DDD: [-0.35, 0.9, 0.7, 0.0002],
  EEE: [0.7, -0.5, 0.8, 0.0005],
  FFF: [0.1, 0.1, 1.2, 0.0001],
};

export function realisticSeries(dates, symbols = Object.keys(loadings)) {
  const random = mulberry32(20261216);
  const market = dates.map(() => normal(random));
  const second = dates.map(() => normal(random));
  return Object.fromEntries(
    symbols.map((symbol) => {
      const [m, f, own, drift] = loadings[symbol];
      let price = 100;
      return [
        symbol,
        dates.map((_, i) => {
          price *= 1 + drift + 0.008 * (m * market[i] + f * second[i] + own * normal(random));
          return price;
        }),
      ];
    }),
  );
}
