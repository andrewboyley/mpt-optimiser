import "fake-indexeddb/auto";
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { IDBFactory } from "fake-indexeddb";
import {
  PortfolioSession,
  PortfolioStorage,
  effectiveHomeCurrency,
  memoryStorage,
} from "../src/portfolio/index.ts";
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
    JSON.stringify({ ...syntheticSeries(symbol, { today: "2026-12-08" }), ...meta[symbol] }),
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

const ZAR = "wallet-ZAR";
const holdingsOf = (portfolio: { wallets: { id: string; holdings: unknown[] }[] }, id: string) =>
  portfolio.wallets.find((w) => w.id === id)!.holdings;

test("add looks the symbol up and stores its confirmed metadata in the wallet it was added in", async () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.addWallet("US", "USD"), { status: "saved" });
  const usd = session.portfolio.wallets[1].id;
  assert.deepEqual(await session.add(usd, "aaa", 10, no), { status: "saved" });
  assert.deepEqual(holdingsOf(reload(), usd), [
    { ticker: "AAA", value: 10, currency: "USD", exchange: "NasdaqGS", type: "EQUITY" },
  ]);
  assert.deepEqual(holdingsOf(reload(), ZAR), []);
  assert.deepEqual(
    reload().wallets.map((w) => w.currency),
    ["ZAR", "USD"],
  );
});

test("a symbol in another currency is refused with the mismatch, creating no wallet", async () => {
  const { session, reload } = fresh();
  assert.deepEqual(await session.add(ZAR, "AAA", 10, yes), {
    status: "invalid",
    message: "AAA trades in USD. Add it to a USD wallet.",
    mismatch: { symbol: "AAA", currency: "USD" },
  });
  assert.equal(reload().wallets.length, 1);
  assert.equal(holdingsOf(reload(), ZAR).length, 0);
});

test("add replaces only after confirmation and refuses invalid input without saving", async () => {
  const { session, reload } = fresh();
  session.addWallet("US", "USD");
  const usd = session.portfolio.wallets[1].id;
  await session.add(usd, "AAA", 10, no);
  assert.deepEqual(await session.add(usd, "AAA", 20, no), { status: "declined" });
  assert.equal((holdingsOf(reload(), usd)[0] as { value: number }).value, 10);
  assert.deepEqual(await session.add(usd, "AAA", 20, yes), { status: "saved" });
  assert.equal((holdingsOf(reload(), usd)[0] as { value: number }).value, 20);
  assert.equal((await session.add(usd, "AAA", -1, yes)).status, "invalid");
  assert.equal((holdingsOf(reload(), usd)[0] as { value: number }).value, 20);
});

test("an unconfirmed symbol fails with a message and changes nothing", async () => {
  const { session, reload } = fresh();
  const result = await session.add(ZAR, "NOPE", 1, yes);
  assert.equal(result.status, "invalid");
  assert.match((result as { message: string }).message, /NOPE was not found/);
  assert.deepEqual(holdingsOf(reload(), ZAR), []);
});

test("remove then undo restores the holding to its wallet and position, and saves", async () => {
  const { session, reload } = fresh();
  session.addWallet("US", "USD");
  const usd = session.portfolio.wallets[1].id;
  for (const symbol of ["AAA", "CCC"]) await session.add(usd, symbol, 1, yes);
  await session.add(usd, "AAA", 1, yes);
  const tickers = () => holdingsOf(reload(), usd).map((h) => (h as { ticker: string }).ticker);
  session.remove(usd, "AAA");
  assert.deepEqual(tickers(), ["CCC"]);
  assert.deepEqual(session.undo(), { status: "saved" });
  assert.deepEqual(tickers(), ["AAA", "CCC"]);
  assert.equal(session.undo(), undefined);
});

test("clear and import save and drop the undo; import creates the wallets the rows name", async () => {
  const { session, reload } = fresh();
  session.addWallet("US", "USD");
  const usd = session.portfolio.wallets[1].id;
  await session.add(usd, "AAA", 1, yes);
  session.remove(usd, "AAA");
  session.clear();
  assert.equal(session.removed, undefined);
  session.importRows([{ wallet: "Retirement", ticker: "ZZZ", value: 5, currency: "EUR" }]);
  assert.deepEqual(
    reload().wallets.map((w) => [w.name, w.currency, w.holdings.length]),
    [
      ["ZAR", "ZAR", 0],
      ["US", "USD", 0],
      ["Retirement", "EUR", 1],
    ],
  );
});

test("field edits save valid values per wallet and leave the record untouched when refused", () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.edit("buyFee", { text: "0.4" }, ZAR), { status: "saved" });
  const refused = session.edit("buyFee", { text: "150" }, ZAR);
  assert.equal(refused.status, "invalid");
  assert.equal(session.portfolio.wallets[0].fees.buyFee, 0.4);
  assert.equal(reload().wallets[0].fees.buyFee, 0.4);
  assert.deepEqual(session.edit("walletAmount", { text: "100" }, ZAR), { status: "saved" });
  assert.equal(reload().wallets[0].amount, 100);
});

test("wallets can be added, renamed and removed, with the rules refusing the rest", async () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.addWallet("TFSA", "ZAR"), { status: "saved" });
  const tfsa = session.portfolio.wallets[1].id;
  assert.equal(session.addWallet("tfsa", "ZAR").status, "invalid");
  assert.deepEqual(session.renameWallet(tfsa, "Tax free"), { status: "saved" });
  assert.equal(reload().wallets[1].name, "Tax free");
  assert.equal(reload().wallets[1].id, tfsa);
  assert.deepEqual(session.removeWallet(tfsa), { status: "saved" });
  assert.equal(session.removeWallet(ZAR).status, "invalid");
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
  session.addWallet("US", "USD");
  assert.deepEqual(await session.add(session.portfolio.wallets[1].id, "AAA", 1, yes), {
    status: "failed",
  });
  const broken = new PortfolioSession(
    new PortfolioStorage(memoryStorage({ portfolio: "{" })),
    options,
  );
  broken.load(() => false);
  assert.ok(broken.readOnlyReason);
  assert.deepEqual(await broken.add(ZAR, "STX40.JO", 1, yes), { status: "read-only" });
});

test("the measuring currency is saved, limited to wallet currencies, and falls back to the first wallet's", () => {
  const { session, reload } = fresh();
  session.addWallet("US", "USD");
  const usd = session.portfolio.wallets[1].id;
  assert.equal(effectiveHomeCurrency(session.portfolio), "ZAR");
  assert.equal(session.setHomeCurrency("USD").status, "saved");
  assert.equal(reload().homeCurrency, "USD");
  assert.equal(effectiveHomeCurrency(reload()), "USD");
  assert.equal(session.setHomeCurrency("EUR").status, "invalid");
  assert.equal(session.portfolio.homeCurrency, "USD", "a refused currency changes nothing");
  session.removeWallet(usd);
  assert.equal(effectiveHomeCurrency(session.portfolio), "ZAR", "no wallet uses USD any more");
});

test("import replaces holdings only: cash, fees and names stay, and a named wallet is created", async () => {
  const { session, reload } = fresh();
  session.edit("walletAmount", { text: "75" }, ZAR);
  session.edit("buyFee", { text: "0.4" }, ZAR);
  await session.add(ZAR, "STX40.JO", 10, yes);
  const result = session.importRows([
    { wallet: "Retirement", ticker: "SAP.DE", value: 7, currency: "EUR" },
  ]);
  assert.equal(result.status, "saved");
  const [zar, retirement] = reload().wallets;
  assert.deepEqual(
    [zar.name, zar.amount, zar.fees.buyFee, zar.holdings.length],
    ["ZAR", 75, 0.4, 0],
  );
  assert.deepEqual(
    [retirement.name, retirement.amount, retirement.holdings.length],
    ["Retirement", 0, 1],
  );
});
