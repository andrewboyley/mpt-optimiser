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
