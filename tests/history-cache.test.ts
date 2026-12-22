import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { getFx, getHistory, HISTORY_CACHE_MAX_AGE_MS } from "../src/history.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";
import { readRecord, writeRecord } from "../src/market/history-cache.ts";
import { StaleHistoryError } from "../src/stale-history-error.ts";

const today = "2026-12-04";
const series = (symbol: string, retrievedAt = new Date().toISOString()) =>
  syntheticSeries(symbol, { today, retrievedAt });
const respond =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });
const offline = async (): Promise<Response> => {
  throw new Error("offline");
};
const counting = (body: unknown) => {
  const fetcher = Object.assign(
    async () => {
      fetcher.calls++;
      return new Response(JSON.stringify(body));
    },
    { calls: 0 },
  );
  return fetcher;
};

test("a miss fetches and stores; a fresh hit does not call the network", async () => {
  const database = new IDBFactory();
  const fetcher = counting(series("ETF5IT.JO"));
  assert.equal((await getHistory("ETF5IT.JO", { fetcher, database })).storageAvailable, true);
  await getHistory("ETF5IT.JO", { fetcher, database });
  assert.equal(fetcher.calls, 1);
});

test("revalidates exactly at 24 hours", async () => {
  const database = new IDBFactory();
  const at = Date.parse("2026-01-01T00:00:00Z");
  const fetcher = counting(series("STXEMG.JO", new Date(at).toISOString()));
  await getHistory("STXEMG.JO", { now: at, fetcher, database });
  await getHistory("STXEMG.JO", { now: at + HISTORY_CACHE_MAX_AGE_MS - 1, fetcher, database });
  assert.equal(fetcher.calls, 1);
  await getHistory("STXEMG.JO", { now: at + HISTORY_CACHE_MAX_AGE_MS, fetcher, database });
  assert.equal(fetcher.calls, 2);
});

test("a failed refresh preserves the cache; stale use is explicit", async () => {
  const database = new IDBFactory();
  const fetcher = counting(series("A"));
  await getHistory("A", { fetcher, database });
  await assert.rejects(
    getHistory("A", { refresh: true, fetcher: offline, database }),
    StaleHistoryError,
  );
  const stale = await getHistory("A", {
    refresh: true,
    allowStale: true,
    fetcher: offline,
    database,
  });
  assert.equal(stale.stale, true);
  assert.equal((await getHistory("A", { fetcher, database })).stale, false);
  assert.equal(fetcher.calls, 1);
});

test("rejects malformed tickers before fetching", async () => {
  const fetcher = counting(series("A"));
  await assert.rejects(getHistory("../NPN", { fetcher, database: new IDBFactory() }));
  assert.equal(fetcher.calls, 0);
});

test("an invalid cached record is a miss, never a fresh hit, and a good refresh repairs it", async () => {
  const database = new IDBFactory();
  const recent = Date.now() - 1000;
  const bad = {
    ...series("CORRUPT", new Date(recent).toISOString()),
    observations: [{ date: "2026-01-02", close: -1 }],
  };
  await writeRecord(
    database,
    { key: "history:CORRUPT:v2", formatVersion: 2, series: bad },
    () => false,
  );
  const fetcher = counting(series("CORRUPT", new Date(recent - 1000).toISOString()));
  await assert.rejects(getHistory("CORRUPT", { fetcher: offline, database }), /offline/);
  await assert.rejects(
    getHistory("CORRUPT", { refresh: true, allowStale: true, fetcher: offline, database }),
    /offline/,
  );
  const repaired = await getHistory("CORRUPT", { fetcher, database });
  assert.equal(repaired.storageAvailable, true);
  assert.equal((await getHistory("CORRUPT", { fetcher: offline, database })).stale, false);
  assert.equal(fetcher.calls, 1);
});

test("an older response never replaces a newer valid record", async () => {
  const database = new IDBFactory();
  const newer = series("A", new Date(Date.now() - 1000).toISOString());
  await getHistory("A", { fetcher: respond(newer), database });
  const older = series("A", new Date(Date.now() - 5000).toISOString());
  older.observations[0].close += 1;
  await getHistory("A", { refresh: true, fetcher: respond(older), database });
  const stored = await readRecord(database, "history:A:v2");
  assert.equal(stored?.series.observations[0].close, newer.observations[0].close);
});

test("only the latest of concurrent refreshes writes", async () => {
  const database = new IDBFactory();
  let releaseOld!: (r: Response) => void;
  const old = new Promise<Response>((resolve) => (releaseOld = resolve));
  const oldRequest = getHistory("A", { refresh: true, fetcher: () => old, database });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const revised = series("A");
  revised.observations[0].close += 5;
  await getHistory("A", { refresh: true, fetcher: respond(revised), database });
  releaseOld(new Response(JSON.stringify(series("A", new Date(Date.now() - 1000).toISOString()))));
  await oldRequest;
  assert.equal(
    (await readRecord(database, "history:A:v2"))?.series.observations[0].close,
    revised.observations[0].close,
  );
});

test("an unavailable store still returns fetched data and reports it", async () => {
  const database = {
    open: () => {
      throw new Error("blocked");
    },
  } as unknown as IDBFactory;
  const result = await getHistory("A", { fetcher: respond(series("A")), database });
  assert.equal(result.storageAvailable, false);
  assert.equal(result.series.symbol, "A");
});

test("surfaces HTTP failures and honours AbortSignal", async () => {
  const database = new IDBFactory();
  await assert.rejects(getHistory("A", { fetcher: respond({}, 429), database }), /busy/);
  await assert.rejects(getHistory("A", { fetcher: respond({}, 500), database }), /\(500\)/);
  await assert.rejects(
    getHistory("A", { fetcher: respond({ bad: true }), database }),
    /no usable price history/,
  );
  const controller = new AbortController();
  const fetcher = ((_url: string, init: RequestInit) =>
    new Promise((_, reject) => {
      if (init.signal!.aborted) reject(init.signal!.reason);
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
    })) as unknown as typeof fetch;
  const pending = getHistory("A", { fetcher, database, signal: controller.signal });
  controller.abort(new DOMException("aborted", "AbortError"));
  await assert.rejects(pending, { name: "AbortError" });
});

test("each full symbol has its own cache key, even when the bare ticker matches", async () => {
  const database = new IDBFactory();
  const fetcher = counting(series("VOD.L"));
  await getHistory("VOD.L", { fetcher, database });
  assert.ok(await readRecord(database, "history:VOD.L:v2"));
  const other = counting(series("VOD"));
  await getHistory("VOD", { fetcher: other, database });
  assert.equal(other.calls, 1);
});

test("requests the symbol url and rejects lower-case symbols", async () => {
  let requested = "";
  const fetcher = (async (url: string) => {
    requested = url;
    return new Response(JSON.stringify(series("BTC-USD")));
  }) as unknown as typeof fetch;
  await getHistory("BTC-USD", { fetcher, database: new IDBFactory() });
  assert.equal(requested, "/api/history?symbol=BTC-USD");
  await assert.rejects(
    getHistory("btc-usd", { fetcher, database: new IDBFactory() }),
    /Invalid symbol/,
  );
});

test("an FX pair is loaded once, cached under its own key and answers for its pair", async () => {
  const database = new IDBFactory();
  let requested = "";
  const body = { ...syntheticSeries("USDZAR", { today, currency: "ZAR" }) };
  const fetcher = (async (url: string) => {
    requested = url;
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  const first = await getFx("USD", "ZAR", { fetcher, database });
  assert.equal(requested, "/api/fx?base=USD&quote=ZAR");
  assert.equal(first.series.symbol, "USDZAR");
  assert.ok(await readRecord(database, "fx:USDZAR:v2"));
  const again = counting(body);
  await getFx("USD", "ZAR", { fetcher: again, database });
  assert.equal(again.calls, 0);
  await assert.rejects(getFx("USD", "zar", { fetcher, database }), /Invalid currency/);
});

test("a future-dated cache record is a miss and a good refresh overwrites it", async () => {
  const database = new IDBFactory();
  const key = "history:AAA:v2";
  const planted = series("AAA", "2999-01-01T00:00:00.000Z");
  await writeRecord(database, { key, formatVersion: 2, series: planted }, () => false);
  await assert.rejects(
    getHistory("AAA", { fetcher: offline, database, allowStale: true }),
    /offline/,
  );
  const good = series("AAA", new Date().toISOString());
  const fetcher = counting(good);
  await getHistory("AAA", { fetcher, database });
  assert.equal(fetcher.calls, 1);
  assert.equal((await readRecord(database, key))?.series.retrievedAt, good.retrievedAt);
});
