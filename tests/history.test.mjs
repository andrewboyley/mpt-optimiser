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

test("maps supported base identifier, exchange-local dates and ZAc to ZAR; drops null adjusted rows", () => {
  const series = historyFromYahoo(chart, "ETF5IT", new Date("2025-02-06T00:00:00Z"));
  assert.deepEqual(series, expectedSeries);
});

test("uses adjusted close only and fails closed for missing or malformed data", () => {
  assert.throws(
    () =>
      historyFromYahoo(
        {
          chart: {
            ...chart.chart,
            result: [
              {
                ...chart.chart.result[0],
                meta: {
                  symbol: "STX40.JO",
                  exchangeName: "JNB",
                  currency: "ZAc",
                  timezone: "SAST",
                  exchangeTimezoneName: "Africa/Johannesburg",
                },
              },
            ],
          },
        },
        "ETF5IT",
      ),
    /unexpected instrument/,
  );
  assert.throws(
    () =>
      historyFromYahoo(
        {
          chart: {
            ...chart.chart,
            result: [
              { ...chart.chart.result[0], indicators: { quote: [{ close: [4312, 5200, 5300] }] } },
            ],
          },
        },
        "ETF5IT",
      ),
    /malformed/,
  );
  assert.throws(
    () =>
      historyFromYahoo(
        {
          chart: {
            ...chart.chart,
            result: [
              { ...chart.chart.result[0], indicators: { adjclose: [{ adjclose: [null, 0, -1] }] } },
            ],
          },
        },
        "ETF5IT",
      ),
    /invalid adjusted-close/,
  );
});

test("rejects malformed ticker input and extra query parameters without fetching", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    throw new Error("must not fetch");
  };
  try {
    const malformed = await handler(new Request("https://site.test/api/history?symbol=../NPN"));
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error, "invalid_ticker");
    const extra = await handler(
      new Request("https://site.test/api/history?symbol=ETF5IT&range=1y"),
    );
    assert.equal(extra.status, 400);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps ETF5IT to a fixed Yahoo five-year daily chart request and returns only the contract", async () => {
  let requested;
  const fetchImpl = async (url) => {
    requested = new URL(url);
    return Response.json(chart);
  };
  const series = await fetchYahooHistory("ETF5IT", fetchImpl);
  assert.equal(requested.origin, "https://query1.finance.yahoo.com");
  assert.equal(requested.pathname, "/v8/finance/chart/ETF5IT.JO");
  assert.deepEqual(Object.fromEntries(requested.searchParams), {
    range: "5y",
    interval: "1d",
    events: "div,splits",
  });
  assert.deepEqual(Object.keys(series), [
    "provider",
    "symbol",
    "currency",
    "sourceCurrency",
    "timezone",
    "adjustment",
    "retrievedAt",
    "observations",
  ]);
});

test("accepts corporate actions and raw/adjusted divergence while using adjusted closes", async () => {
  const withDividend = structuredClone(chart);
  withDividend.chart.result[0].events = { dividends: { 1738537200: { amount: 1 } } };
  assert.equal(
    (await fetchYahooHistory("ETF5IT", async () => Response.json(withDividend))).symbol,
    "ETF5IT.JO",
  );

  const withSplit = structuredClone(chart);
  withSplit.chart.result[0].events = { splits: { 1738537200: { numerator: 2, denominator: 1 } } };
  assert.equal(
    (await fetchYahooHistory("ETF5IT", async () => Response.json(withSplit))).symbol,
    "ETF5IT.JO",
  );

  const diverged = structuredClone(chart);
  diverged.chart.result[0].indicators.adjclose[0].adjclose[0] = 4300;
  const result = await fetchYahooHistory("ETF5IT", async () => Response.json(diverged));
  assert.equal(result.observations[0].close, 43);
});

test("GET handler returns a ticker-qualified JSE series", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json(chart);
  try {
    const response = await handler(new Request("https://site.test/api/history?symbol=ETF5IT"));
    assert.equal(response.status, 200);
    const series = await response.json();
    assert.equal(series.symbol, "ETF5IT.JO");
    assert.deepEqual(series.observations, expectedSeries.observations);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps arbitrary valid JSE identifiers only after Yahoo confirms the exact JSE instrument", async () => {
  const jseChart = structuredClone(chart);
  jseChart.chart.result[0].meta.symbol = "NPN.JO";
  let requested;
  const series = await fetchYahooHistory("NPN", async (url) => {
    requested = new URL(url);
    return Response.json(jseChart);
  });
  assert.equal(requested.pathname, "/v8/finance/chart/NPN.JO");
  assert.equal(series.symbol, "NPN.JO");
  assert.throws(() => historyFromYahoo(jseChart, "../NPN"), /Malformed/);
  await assert.rejects(
    () =>
      fetchYahooHistory("UNKNOWN", async () =>
        Response.json({ chart: { result: null, error: { code: "Not Found" } } }),
      ),
    (error) => error.code === "unknown_instrument",
  );
});

test("reports upstream timeout and throttling distinctly without approving a symbol", async () => {
  await assert.rejects(
    () =>
      fetchYahooHistory("ETF5IT", async (_url, { signal }) => {
        await new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
        );
      }),
    (error) => error.name === "AbortError",
  );

  await assert.rejects(
    () => fetchYahooHistory("ETF5IT", async () => new Response("", { status: 429 })),
    (error) => error.code === "upstream_throttled",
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
