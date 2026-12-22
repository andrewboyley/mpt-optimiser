import "fake-indexeddb/auto";
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { IDBFactory } from "fake-indexeddb";
import { PortfolioSession, PortfolioStorage, memoryStorage } from "../src/portfolio/index.ts";
import { syntheticSeries } from "./fixtures/market/synthetic-series.ts";

// Hand-written provider answers keyed by symbol: the add looks the symbol up through /api/history.
const meta: Record<string, { currency: string; exchange: string; type: string }> = {
  AAA: { currency: "USD", exchange: "NasdaqGS", type: "EQUITY" },
  BBB: { currency: "GBP", exchange: "LSE", type: "ETF" },
  CCC: { currency: "USD", exchange: "NYSE", type: "EQUITY" },
  "STX40.JO": { currency: "ZAR", exchange: "Johannesburg", type: "ETF" },
};
const fetcher = (async (url: string) => {
  const symbol = new URL(url, "http://x").searchParams.get("symbol")!;
  if (!meta[symbol]) return new Response("{}", { status: 404 });
  return new Response(
    JSON.stringify({ ...syntheticSeries(symbol, { today: "2026-12-04" }), ...meta[symbol] }),
  );
}) as unknown as typeof fetch;

const fresh = () => {
  const backing = memoryStorage();
  const session = new PortfolioSession(new PortfolioStorage(backing), {
    fetcher,
    database: new IDBFactory(),
  });
  session.load(() => false);
  return { backing, session, reload: () => new PortfolioStorage(backing).load(() => false) };
};
const yes = () => true;
const no = () => false;

test("add looks the symbol up, stores its confirmed metadata and a wallet, and saves", async () => {
  const { session, reload } = fresh();
  assert.deepEqual(await session.add("aaa", 10, no), { status: "saved" });
  assert.deepEqual(reload().holdings, [
    { ticker: "AAA", value: 10, currency: "USD", exchange: "NasdaqGS", type: "EQUITY" },
  ]);
  assert.deepEqual(
    reload().wallets.map((w) => w.currency),
    ["ZAR", "USD"],
  );
});

test("add replaces only after confirmation and refuses invalid input without saving", async () => {
  const { session, reload } = fresh();
  await session.add("AAA", 10, no);
  assert.deepEqual(await session.add("AAA", 20, no), { status: "declined" });
  assert.equal(reload().holdings[0].value, 10);
  assert.deepEqual(await session.add("AAA", 20, yes), { status: "saved" });
  assert.equal(reload().holdings[0].value, 20);
  assert.equal((await session.add("AAA", -1, yes)).status, "invalid");
  assert.equal(reload().holdings[0].value, 20);
});

test("an unconfirmed symbol fails with a message and changes nothing", async () => {
  const { session, reload } = fresh();
  const result = await session.add("NOPE", 1, yes);
  assert.equal(result.status, "invalid");
  assert.match((result as { message: string }).message, /NOPE was not found/);
  assert.deepEqual(reload().holdings, []);
});

test("remove then undo restores the holding at its position and saves", async () => {
  const { session, reload } = fresh();
  for (const symbol of ["AAA", "BBB", "CCC"]) await session.add(symbol, 1, yes);
  session.remove("BBB");
  assert.deepEqual(
    reload().holdings.map((h) => h.ticker),
    ["AAA", "CCC"],
  );
  assert.deepEqual(session.undo(), { status: "saved" });
  assert.deepEqual(
    reload().holdings.map((h) => h.ticker),
    ["AAA", "BBB", "CCC"],
  );
  assert.equal(session.undo(), undefined);
});

test("clear and replaceAll save and drop the undo; replaceAll adds wallets for new currencies", async () => {
  const { session, reload } = fresh();
  await session.add("AAA", 1, yes);
  session.remove("AAA");
  session.clear();
  assert.equal(session.removed, undefined);
  session.replaceAll([{ ticker: "ZZZ", value: 5, currency: "EUR" }]);
  assert.equal(reload().holdings[0].ticker, "ZZZ");
  assert.ok(reload().wallets.some((w) => w.currency === "EUR"));
});

test("field edits save valid values per currency and leave the record untouched when refused", () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.edit("buyFee", { text: "0.4" }, "ZAR"), { status: "saved" });
  const refused = session.edit("buyFee", { text: "150" }, "ZAR");
  assert.equal(refused.status, "invalid");
  assert.equal(session.portfolio.fees.ZAR.buyFee, 0.4);
  assert.equal(reload().fees.ZAR.buyFee, 0.4);
  assert.deepEqual(session.edit("walletAmount", { text: "100" }, "ZAR"), { status: "saved" });
  assert.equal(reload().wallets[0].amount, 100);
});

test("wallets can be added and removed, with the rules refusing the rest", async () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.addWallet("EUR"), { status: "saved" });
  assert.equal(session.addWallet("EUR").status, "invalid");
  assert.deepEqual(session.removeWallet("EUR"), { status: "saved" });
  assert.equal(session.removeWallet("ZAR").status, "invalid");
  assert.equal(reload().wallets.length, 1);
});

test("a failing store reports failed and a read-only store reports read-only", async () => {
  const failing = {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {
      throw new Error("full");
    },
  };
  const options = { fetcher, database: new IDBFactory() };
  const session = new PortfolioSession(new PortfolioStorage(failing), options);
  session.load(() => false);
  assert.deepEqual(await session.add("AAA", 1, yes), { status: "failed" });
  const broken = new PortfolioSession(
    new PortfolioStorage(memoryStorage({ portfolio: "{" })),
    options,
  );
  broken.load(() => false);
  assert.ok(broken.readOnlyReason);
  assert.deepEqual(await broken.add("AAA", 1, yes), { status: "read-only" });
});
