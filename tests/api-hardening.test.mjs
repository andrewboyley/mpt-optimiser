import assert from "node:assert/strict";
import test from "node:test";
import history, { failureResponse, fetchYahooHistory } from "../netlify/functions/history.mjs";
import fx from "../netlify/functions/fx.mjs";
import search, { searchYahoo } from "../netlify/functions/search.mjs";

const handlers = {
  history: [history, "https://site.test/api/history?symbol=AAPL"],
  fx: [fx, "https://site.test/api/fx?base=USD&quote=EUR"],
  search: [search, "https://site.test/api/search?q=a"],
};

test("every function answers other methods with 405, Allow: GET and JSON", async () => {
  for (const [name, [handler, url]] of Object.entries(handlers))
    for (const method of ["POST", "PUT", "DELETE", "OPTIONS", "HEAD"]) {
      const response = await handler(new Request(url, { method }));
      assert.equal(response.status, 405, `${name} ${method}`);
      assert.equal(response.headers.get("allow"), "GET", `${name} ${method}`);
      assert.match(response.headers.get("content-type"), /application\/json/);
    }
});

test("function responses are same-origin only", async () => {
  const response = await history(new Request("https://site.test/api/history"));
  assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});

test("unexpected errors never reach the client", async () => {
  for (const error of [
    Object.assign(new Error("secret /var/task/stack at db"), { code: "weird" }),
    new Error("secret internal detail"),
    null,
  ]) {
    const response = failureResponse(error);
    assert.equal(response.status, 502);
    const text = await response.text();
    assert.doesNotMatch(text, /secret|stack|null/);
    assert.equal(JSON.parse(text).error, "invalid_response");
  }
});

test("upstream calls refuse redirects", async () => {
  const seen = [];
  const spy = async (_url, init) => {
    seen.push(init.redirect);
    return new Response("{}");
  };
  await fetchYahooHistory("AAPL", spy).catch(() => {});
  await searchYahoo("a", spy).catch(() => {});
  assert.deepEqual(seen, ["error", "error"]);
});

const chartBody = {
  chart: {
    error: null,
    result: [
      {
        meta: {
          symbol: "AAPL",
          currency: "USD",
          instrumentType: "EQUITY",
          exchangeTimezoneName: "America/New_York",
        },
        timestamp: [1738537200, 1738623600],
        indicators: { quote: [{ close: [1, 2] }], adjclose: [{ adjclose: [1, 2] }] },
      },
    ],
  },
};
const withFetch = async (upstream, run) => {
  const original = globalThis.fetch;
  globalThis.fetch = upstream;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};

test("successful history and FX replies are cached briefly on the CDN, errors never", async () => {
  const ok = await withFetch(
    async () => Response.json(chartBody),
    () => history(new Request(handlers.history[1])),
  );
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("netlify-cdn-cache-control"), /s-maxage=300/);
  const pair = structuredClone(chartBody);
  pair.chart.result[0].meta.symbol = "USDEUR=X";
  const fxOk = await withFetch(
    async () => Response.json(pair),
    () => fx(new Request(handlers.fx[1])),
  );
  assert.equal(fxOk.status, 200);
  assert.match(fxOk.headers.get("netlify-cdn-cache-control"), /s-maxage=300/);
  const bad = await withFetch(
    async () => new Response("", { status: 500 }),
    () => history(new Request(handlers.history[1])),
  );
  assert.equal(bad.headers.get("netlify-cdn-cache-control"), null);
  assert.equal(bad.headers.get("cache-control"), "no-store");
});

test("a throttled reply says when to retry", async () => {
  const response = await withFetch(
    async () => new Response("", { status: 429 }),
    () => history(new Request(handlers.history[1])),
  );
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("retry-after"), "60");
});

test("search rejects control characters in q", async () => {
  const response = await search(new Request("https://site.test/api/search?q=a%00b"));
  assert.equal(response.status, 400);
});
