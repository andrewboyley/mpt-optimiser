import assert from "node:assert/strict";
import test from "node:test";
import handler, { config } from "../netlify/functions/fx.mjs";

// Hand-written chart for a currency pair.
const pair = {
  chart: {
    error: null,
    result: [
      {
        meta: {
          symbol: "USDZAR=X",
          exchangeName: "CCY",
          fullExchangeName: "CCY",
          currency: "ZAR",
          instrumentType: "CURRENCY",
          exchangeTimezoneName: "Europe/London",
        },
        timestamp: [1738537200, 1738623600],
        indicators: { quote: [{ close: [18.5, 18.25] }], adjclose: [{ adjclose: [18.5, 18.25] }] },
      },
    ],
  },
};

const call = async (query, upstream) => {
  const original = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    return upstream();
  };
  try {
    return { response: await handler(new Request(`https://site.test/api/fx${query}`)), requested };
  } finally {
    globalThis.fetch = original;
  }
};

test("asks Yahoo for BASEQUOTE=X and answers with the pair symbol", async () => {
  const { response, requested } = await call("?base=USD&quote=ZAR", () => Response.json(pair));
  assert.equal(response.status, 200);
  assert.match(requested[0], /\/v8\/finance\/chart\/USDZAR%3DX\?/);
  const series = await response.json();
  assert.deepEqual(
    [series.symbol, series.currency, series.observations],
    [
      "USDZAR",
      "ZAR",
      [
        { date: "2025-02-02", close: 18.5 },
        { date: "2025-02-03", close: 18.25 },
      ],
    ],
  );
});

test("rejects malformed or extra parameters without fetching", async () => {
  for (const query of ["", "?base=USD", "?base=usd&quote=ZAR", "?base=USD&quote=ZAR&x=1"]) {
    const { response, requested } = await call(query, () => {
      throw new Error("must not fetch");
    });
    assert.equal(response.status, 400, query);
    assert.equal(requested.length, 0);
  }
});

test("maps an unknown pair to 404", async () => {
  const { response } = await call("?base=USD&quote=QQQ", () =>
    Response.json({ chart: { result: null, error: { code: "Not Found" } } }),
  );
  assert.equal(response.status, 404);
});

test("has its own path and a burst limit", () => {
  assert.equal(config.path, "/api/fx");
  assert.equal(config.rateLimit.windowLimit, 30);
});
