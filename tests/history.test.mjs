import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import handler, {
  config,
  fetchYahooHistory,
  historyFromYahoo,
} from "../netlify/functions/history.mjs";

const chart = JSON.parse(
  await readFile(new URL("./fixtures/synthetic-yahoo-chart.json", import.meta.url), "utf8"),
);
const expectedSeries = JSON.parse(
  await readFile(new URL("./fixtures/synthetic-history-series.json", import.meta.url), "utf8"),
);

const withResult = (patch) => ({
  chart: { error: null, result: [{ ...chart.chart.result[0], ...patch }] },
});
const withMeta = (patch) => withResult({ meta: { ...chart.chart.result[0].meta, ...patch } });
const NOW = new Date("2025-02-06T00:00:00Z");

// A London line quoted in pence, hand-written.
const vodafone = withResult({
  meta: {
    symbol: "VOD.L",
    exchangeName: "LSE",
    fullExchangeName: "LSE",
    currency: "GBp",
    instrumentType: "EQUITY",
    exchangeTimezoneName: "Europe/London",
    priceHint: 2,
  },
  timestamp: [1738569600, 1738656000],
  indicators: { quote: [{ close: [7210, 7250] }], adjclose: [{ adjclose: [7205, 7250] }] },
});

test("normalises a pence quote to pounds and keeps the confirmed metadata", () => {
  assert.deepEqual(historyFromYahoo(vodafone, "VOD.L", NOW), {
    provider: "yahoo",
    symbol: "VOD.L",
    currency: "GBP",
    exchange: "LSE",
    type: "EQUITY",
    timezone: "Europe/London",
    unadjusted: false,
    retrievedAt: "2025-02-06T00:00:00.000Z",
    observations: [
      { date: "2025-02-03", close: 72.05 },
      { date: "2025-02-04", close: 72.5 },
    ],
  });
});

test("maps ZAc and ILA sub-units and a JSE fixture to the contract", () => {
  assert.deepEqual(historyFromYahoo(chart, "ETF5IT.JO", NOW), expectedSeries);
  const israel = historyFromYahoo(withMeta({ symbol: "TEVA.TA", currency: "ILA" }), "TEVA.TA", NOW);
  assert.equal(israel.currency, "ILS");
  assert.equal(israel.observations[0].close, 43.12);
});

test("accepts crypto, currencies, indices and futures with their own symbols", () => {
  for (const [symbol, instrumentType, currency] of [
    ["BTC-USD", "CRYPTOCURRENCY", "USD"],
    ["EURUSD=X", "CURRENCY", "USD"],
    ["^GSPC", "INDEX", "USD"],
    ["GC=F", "FUTURE", "USD"],
  ]) {
    const series = historyFromYahoo(
      withMeta({ symbol, instrumentType, currency, exchangeTimezoneName: "UTC" }),
      symbol,
      NOW,
    );
    assert.deepEqual(
      [series.symbol, series.type, series.currency],
      [symbol, instrumentType, currency],
    );
  }
});

test("falls back to close and says so when there is no adjusted close", () => {
  const series = historyFromYahoo(
    withResult({
      indicators: { quote: [{ close: [4312, null, 5300] }] },
    }),
    "ETF5IT.JO",
    NOW,
  );
  assert.equal(series.unadjusted, true);
  assert.deepEqual(series.observations, [
    { date: "2025-02-03", close: 43.12 },
    { date: "2025-02-05", close: 53 },
  ]);
});

test("rejects a chart that does not confirm the symbol, currency and type", () => {
  for (const patch of [
    { symbol: "OTHER.JO" },
    { currency: undefined },
    { instrumentType: undefined },
  ])
    assert.throws(
      () => historyFromYahoo(withMeta(patch), "ETF5IT.JO", NOW),
      /unexpected instrument/,
    );
  assert.throws(() => historyFromYahoo(chart, "../NPN"), /Malformed/);
});

test("fails closed for malformed or invalid observations", () => {
  assert.throws(
    () =>
      historyFromYahoo(withResult({ indicators: { adjclose: [{ adjclose: [1] }] } }), "ETF5IT.JO"),
    /malformed/,
  );
  assert.throws(
    () =>
      historyFromYahoo(
        withResult({ indicators: { adjclose: [{ adjclose: [null, 0, -1] }] } }),
        "ETF5IT.JO",
      ),
    /invalid/,
  );
});

test("rejects malformed symbols and extra query parameters without fetching", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("must not fetch");
  };
  try {
    const malformed = await handler(new Request("https://site.test/api/history?symbol=../NPN"));
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error, "invalid_symbol");
    const extra = await handler(
      new Request("https://site.test/api/history?symbol=ETF5IT.JO&range=1y"),
    );
    assert.equal(extra.status, 400);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests the full provider symbol as a fixed five-year daily chart", async () => {
  let requested;
  const series = await fetchYahooHistory("^GSPC", async (url) => {
    requested = new URL(url);
    return Response.json(withMeta({ symbol: "^GSPC", instrumentType: "INDEX", currency: "USD" }));
  });
  assert.equal(requested.origin, "https://query1.finance.yahoo.com");
  assert.equal(requested.pathname, "/v8/finance/chart/%5EGSPC");
  assert.deepEqual(Object.fromEntries(requested.searchParams), {
    range: "5y",
    interval: "1d",
    events: "div,splits",
  });
  assert.equal(series.symbol, "^GSPC");
});

test("accepts corporate actions and raw/adjusted divergence while using adjusted closes", async () => {
  const withDividend = structuredClone(chart);
  withDividend.chart.result[0].events = { dividends: { 1738537200: { amount: 1 } } };
  assert.equal(
    (await fetchYahooHistory("ETF5IT.JO", async () => Response.json(withDividend))).symbol,
    "ETF5IT.JO",
  );
  const diverged = structuredClone(chart);
  diverged.chart.result[0].indicators.adjclose[0].adjclose[0] = 4300;
  const result = await fetchYahooHistory("ETF5IT.JO", async () => Response.json(diverged));
  assert.equal(result.observations[0].close, 43);
});

test("GET handler returns the series", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json(chart);
  try {
    const response = await handler(new Request("https://site.test/api/history?symbol=ETF5IT.JO"));
    assert.equal(response.status, 200);
    const series = await response.json();
    assert.equal(series.symbol, "ETF5IT.JO");
    assert.deepEqual(series.observations, expectedSeries.observations);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps provider errors to distinct statuses", async () => {
  const originalFetch = globalThis.fetch;
  const status = async (upstream) => {
    globalThis.fetch = upstream;
    const response = await handler(new Request("https://site.test/api/history?symbol=NOPE"));
    return [response.status, (await response.json()).error];
  };
  try {
    assert.deepEqual(
      await status(async () =>
        Response.json({ chart: { result: null, error: { code: "Not Found" } } }),
      ),
      [404, "unknown_instrument"],
    );
    assert.deepEqual(await status(async () => new Response("", { status: 429 })), [
      503,
      "upstream_throttled",
    ]);
    assert.deepEqual(await status(async () => new Response("", { status: 500 })), [
      502,
      "upstream_unavailable",
    ]);
    assert.deepEqual(await status(async () => new Response("{", { status: 200 })), [
      502,
      "invalid_response",
    ]);
    assert.deepEqual(
      await status(async () => {
        throw new TypeError("network");
      }),
      [502, "upstream_unavailable"],
    );
    assert.deepEqual(await status(async () => Response.json(withMeta({ symbol: "OTHER" }))), [
      502,
      "invalid_response",
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reports upstream timeout and throttling distinctly", async () => {
  await assert.rejects(
    () =>
      fetchYahooHistory("ETF5IT.JO", async (_url, { signal }) => {
        await new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
        );
      }),
    (error) => error.name === "AbortError",
  );
});

test("Netlify applies a per-client burst limit, not a global monthly spend cap", () => {
  assert.equal(config.path, "/api/history");
  assert.deepEqual(config.rateLimit, {
    windowLimit: 30,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  });
});
