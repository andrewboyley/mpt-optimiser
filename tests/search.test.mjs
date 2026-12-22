import assert from "node:assert/strict";
import test from "node:test";
import handler, { config, searchYahoo } from "../netlify/functions/search.mjs";

const yahooBody = {
  quotes: [
    {
      symbol: "NPN.JO",
      shortname: "NASPERS-N",
      longname: "Naspers Limited",
      exchange: "JNB",
      exchDisp: "Johannesburg Stock Exchange",
      quoteType: "EQUITY",
      typeDisp: "Equity",
      score: 31000,
      isYahooFinance: true,
    },
    {
      symbol: "BTC-USD",
      longname: "Bitcoin USD",
      exchange: "CCC",
      exchDisp: "CCC",
      quoteType: "CRYPTOCURRENCY",
      typeDisp: "Cryptocurrency",
    },
  ],
  news: [],
};

const reply = (body, init) => async () => new Response(JSON.stringify(body), init);
const realFetch = globalThis.fetch;
const call = async (url, upstream) => {
  globalThis.fetch = upstream;
  try {
    return await handler(typeof url === "string" ? new Request(url) : url);
  } finally {
    globalThis.fetch = realFetch;
  }
};
const request = (q) => new Request(`https://site.test/api/search?q=${encodeURIComponent(q)}`);

test("maps Yahoo rows to symbol, name, exchange and type", async () => {
  assert.deepEqual(await searchYahoo("naspres", reply(yahooBody)), [
    {
      symbol: "NPN.JO",
      name: "NASPERS-N",
      exchange: "Johannesburg Stock Exchange",
      type: "Equity",
    },
    { symbol: "BTC-USD", name: "Bitcoin USD", exchange: "CCC", type: "Cryptocurrency" },
  ]);
});

test("asks Yahoo for fuzzy symbol matches only", async () => {
  let seen;
  await searchYahoo("naspres", async (url) => {
    seen = new URL(url);
    return new Response(JSON.stringify(yahooBody));
  });
  assert.equal(seen.pathname, "/v1/finance/search");
  assert.equal(seen.searchParams.get("q"), "naspres");
  assert.equal(seen.searchParams.get("quotesCount"), "8");
  assert.equal(seen.searchParams.get("newsCount"), "0");
  assert.equal(seen.searchParams.get("enableFuzzyQuery"), "true");
});

test("serves rows with a one-day CDN cache", async () => {
  const response = await call(request(" naspres "), reply(yahooBody));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).results[0].symbol, "NPN.JO");
  assert.match(response.headers.get("netlify-cdn-cache-control"), /s-maxage=86400/);
  assert.equal(config.path, "/api/search");
});

test("rejects missing, blank, long or extra query parameters", async () => {
  for (const url of [
    "https://site.test/api/search",
    "https://site.test/api/search?q=%20%20",
    `https://site.test/api/search?q=${"a".repeat(41)}`,
    "https://site.test/api/search?q=a&q=b",
    "https://site.test/api/search?q=a&x=1",
  ]) {
    const response = await call(url, reply(yahooBody));
    assert.equal(response.status, 400, url);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  assert.equal((await call(request("a".repeat(40)), reply(yahooBody))).status, 200);
});

test("maps upstream failures to 504, 503 and 502 without caching", async () => {
  const cases = [
    [async () => Promise.reject(Object.assign(new Error("t"), { name: "AbortError" })), 504],
    [reply({}, { status: 429 }), 503],
    [reply({}, { status: 500 }), 502],
    [async () => new Response("not json"), 502],
    [reply({ quotes: "nope" }), 502],
    [async () => Promise.reject(new TypeError("fetch failed")), 502],
  ];
  for (const [upstream, status] of cases) {
    const response = await call(request("naspres"), upstream);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("netlify-cdn-cache-control"), null);
  }
});

test("rejects methods other than GET", async () => {
  const response = await handler(
    new Request("https://site.test/api/search?q=a", { method: "POST" }),
  );
  assert.equal(response.status, 405);
});
