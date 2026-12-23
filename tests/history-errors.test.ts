import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { getHistory } from "../src/history.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

const respond =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });
const failing = (error: Error) => async (): Promise<Response> => {
  throw error;
};
const message = async (fetcher: typeof fetch, ticker = "STX40") => {
  try {
    await getHistory(ticker, { fetcher, database: new IDBFactory() });
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("expected a failure");
};

test("every failure names the symbol, says nothing changed and gives one next action", async () => {
  const cases: [string, typeof fetch, RegExp][] = [
    ["404", respond({}, 404), /STX40 was not found\..*Check the symbol/s],
    ["500", respond({}, 500), /price service failed \(500\) for STX40.*Try again/s],
    ["502", respond({}, 502), /price service failed \(502\) for STX40.*Try again/s],
    ["429", respond({}, 429), /busy.*STX40.*Try again/s],
    [
      "network",
      failing(new TypeError("Failed to fetch")) as unknown as typeof fetch,
      /Could not reach the price service for STX40\..*Check your connection/s,
    ],
    [
      "empty",
      respond({
        ...syntheticSeries("STX40", { today: "2026-12-08" }),
        observations: [],
      }),
      /no price history for STX40.*Check the symbol/s,
    ],
    ["garbage", respond({ bad: true }), /no usable price history for STX40/s],
  ];
  for (const [name, fetcher, expected] of cases) {
    const text = await message(fetcher);
    assert.match(text, expected, name);
    assert.doesNotMatch(text, /Invalid history response|zod|Too small|Failed to fetch/, name);
    assert.match(text, /unchanged/i, name);
  }
});

test("offline gets its own message and saved holdings are mentioned", async () => {
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  try {
    const text = await message(
      failing(new TypeError("Failed to fetch")) as unknown as typeof fetch,
    );
    assert.match(text, /offline.*STX40.*saved/is);
  } finally {
    Reflect.deleteProperty(globalThis, "navigator");
  }
});

test("aborts stay aborts and a cached series still raises the stale error type", async () => {
  const controller = new AbortController();
  const aborted = failing(new DOMException("stop", "AbortError")) as unknown as typeof fetch;
  await assert.rejects(
    getHistory("STX40", {
      fetcher: aborted,
      database: new IDBFactory(),
      signal: controller.signal,
    }),
    { name: "AbortError" },
  );
  const database = new IDBFactory();
  const good = syntheticSeries("STX40", {
    today: "2026-12-08",
    retrievedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
  });
  await getHistory("STX40", {
    fetcher: respond(good),
    database,
    now: Date.parse(good.retrievedAt),
  });
  await assert.rejects(getHistory("STX40", { fetcher: respond({}, 500), database }), (error) => {
    assert.ok(error instanceof StaleHistoryError);
    assert.match(error.message, /STX40.*Cached prices are kept/s);
    return true;
  });
});

test("a request that hangs times out with a plain message, and a user abort stays an abort", async () => {
  const hang = ((_url: string, init: RequestInit) =>
    new Promise((_, reject) => {
      const { signal } = init;
      if (signal!.aborted) return reject(signal!.reason);
      signal!.addEventListener("abort", () => reject(signal!.reason), { once: true });
    })) as unknown as typeof fetch;
  const timedOut = await (async () => {
    try {
      await getHistory("STX40", { fetcher: hang, database: new IDBFactory(), timeoutMs: 20 });
    } catch (error) {
      return error as Error;
    }
  })();
  assert.match(timedOut!.message, /took too long.*STX40.*unchanged.*Try again/s);

  const controller = new AbortController();
  const pending = getHistory("STX40", {
    fetcher: hang,
    database: new IDBFactory(),
    signal: controller.signal,
    timeoutMs: 5000,
  });
  controller.abort();
  await assert.rejects(pending, (error: Error) => error.name === "AbortError");
});
