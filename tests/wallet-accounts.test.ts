import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  PortfolioStorage,
  addHolding,
  addWallet,
  decodePortfolio,
  editField,
  emptyPortfolio,
  holdingsCsv,
  importHoldings,
  memoryStorage,
  parseHoldingsCsv,
  removeHolding,
  removeWallet,
  renameWallet,
  restoreHolding,
  updateHolding,
  type KeyValueStore,
  type Portfolio,
} from "../src/portfolio/index.ts";

const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
const usd = { currency: "USD", exchange: "NasdaqGS", type: "EQUITY" };
const ids =
  (...list: string[]) =>
  () =>
    list.shift()!;
const ok = <T>(result: { ok: boolean; value?: T; message?: string }) => {
  assert.ok(result.ok, result.message);
  return result.value as T;
};
const message = (result: { ok: boolean; message?: string }) => {
  assert.equal(result.ok, false);
  return String(result.message);
};
/** Main (ZAR, default), TFSA (ZAR) and US (USD), with ids w1 w2 w3. */
const three = (): Portfolio => {
  let p = emptyPortfolio();
  p = ok(addWallet(p, "TFSA", "ZAR", ids("w2")));
  return ok(addWallet(p, "US", "USD", ids("w3")));
};

test("a new portfolio has one empty default wallet named after its currency, with zero fees", () => {
  assert.deepEqual(emptyPortfolio(), {
    homeCurrency: "ZAR",
    wallets: [
      { id: "wallet-ZAR", name: "ZAR", currency: "ZAR", amount: 0, fees: zero, holdings: [] },
    ],
  });
});

test("wallets are named, may share a currency, and names are unique ignoring case", () => {
  const p = three();
  assert.deepEqual(
    p.wallets.map((w) => [w.id, w.name, w.currency]),
    [
      ["wallet-ZAR", "ZAR", "ZAR"],
      ["w2", "TFSA", "ZAR"],
      ["w3", "US", "USD"],
    ],
  );
  assert.deepEqual(p.wallets[1].fees, zero);
  assert.match(message(addWallet(p, "tfsa", "ZAR")), /already/);
  assert.match(message(addWallet(p, " TFSA ", "EUR")), /already/);
  assert.match(message(addWallet(p, "Euro", "BTC")), /currency/);
  assert.match(message(addWallet(p, "x".repeat(41), "EUR")), /40/);
  // A blank name defaults to the currency code; a second one would repeat it.
  assert.equal(ok(addWallet(p, "  ", "EUR", ids("w4"))).wallets[3].name, "EUR");
  assert.match(message(addWallet(p, "", "ZAR")), /already/);
});

test("renaming keeps the id and refuses another wallet's name, ignoring case", () => {
  const p = three();
  const renamed = ok(renameWallet(p, "w2", "Tax free"));
  assert.deepEqual(renamed.wallets[1], { ...p.wallets[1], name: "Tax free" });
  assert.equal(ok(renameWallet(p, "w2", "tfsa")).wallets[1].name, "tfsa");
  assert.match(message(renameWallet(p, "w2", "us")), /already/);
  assert.match(message(renameWallet(p, "w2", "   ")), /name/);
  assert.match(message(renameWallet(p, "nope", "X")), /no such wallet/i);
});

test("a wallet can be removed only when empty, and never the last one", () => {
  const p = ok(addHolding(three(), "w3", "AAPL", 10, usd));
  assert.match(message(removeWallet(p, "w3")), /holdings/);
  assert.deepEqual(
    ok(removeWallet(p, "w2")).wallets.map((w) => w.id),
    ["wallet-ZAR", "w3"],
  );
  const single = ok(removeWallet(ok(removeWallet(three(), "w2")), "w3"));
  assert.match(message(removeWallet(single, "wallet-ZAR")), /last/);
});

test("a holding belongs to the wallet it was added in; the same symbol may sit in two wallets", () => {
  let p = ok(addHolding(three(), "w3", "aapl", 10, usd));
  assert.deepEqual(p.wallets[2].holdings, [{ ticker: "AAPL", value: 10, ...usd }]);
  assert.deepEqual(p.wallets[0].holdings, []);
  const second = { currency: "USD", exchange: "NasdaqGS", type: "EQUITY" };
  p = ok(addWallet(p, "US 2", "USD", ids("w4")));
  p = ok(addHolding(p, "w4", "AAPL", 5, second));
  assert.deepEqual(
    p.wallets.flatMap((w) => w.holdings.map((h) => [w.id, h.ticker, h.value])),
    [
      ["w3", "AAPL", 10],
      ["w4", "AAPL", 5],
    ],
  );
  // Adding again in the same wallet replaces its value.
  const again = ok(addHolding(p, "w3", "AAPL", 12, usd));
  assert.deepEqual(
    again.wallets[2].holdings.map((h) => h.value),
    [12],
  );
  assert.equal(again.wallets[3].holdings[0].value, 5);
});

test("a symbol in another currency is refused with a message that names the wallet to use", () => {
  const p = three();
  const refused = addHolding(p, "wallet-ZAR", "AAPL", 10, usd);
  assert.deepEqual(refused, {
    ok: false,
    message: "AAPL trades in USD. Add it to a USD wallet.",
    mismatch: { symbol: "AAPL", currency: "USD" },
  });
  assert.equal(p.wallets[0].holdings.length, 0);
  assert.match(message(addHolding(p, "gone", "AAPL", 1, usd)), /no such wallet/i);
});

test("holding rules: symbols, amounts in the wallet's own decimals, and the holdings cap", () => {
  const p = three();
  assert.equal(addHolding(p, "w3", "../BAD", 1, usd).ok, false);
  assert.equal(addHolding(p, "w3", "AAA", -1, usd).ok, false);
  assert.equal(addHolding(p, "w3", "AAA", null, usd).ok, false);
  assert.equal(addHolding(p, "w3", "AAA", 1.005, usd).ok, false);
  assert.equal(addHolding(p, "w3", "AAA", 1e12 + 1, usd).ok, false);
  assert.equal(addHolding(p, "w3", "AAA", 1e12, usd).ok, true);
  let full = p;
  for (let i = 0; i < 250; i++) {
    full = ok(addHolding(full, "w3", `A${i}`, 1, usd));
    full = ok(addHolding(full, "w2", `B${i}`, 1, { currency: "ZAR" }));
  }
  assert.match(message(addHolding(full, "w3", "ZZZ", 1, usd)), /at most 500/);
  assert.equal(addHolding(full, "w3", "A1", 2, usd).ok, true);
});

test("update, remove and restore act inside one wallet", () => {
  let p = ok(addHolding(three(), "w3", "AAPL", 10, usd));
  p = ok(addHolding(p, "w3", "MSFT", 20, usd));
  p = ok(addHolding(p, "w3", "NVDA", 30, usd));
  assert.equal(ok(updateHolding(p, "w3", "aapl", 9)).wallets[2].holdings[0].value, 9);
  assert.match(message(updateHolding(p, "w2", "AAPL", 9)), /not in/);
  assert.equal(updateHolding(p, "w3", "AAPL", -1).ok, false);
  const removed = ok(removeHolding(p, "w3", "MSFT"));
  assert.deepEqual(
    removed.wallets[2].holdings.map((h) => h.ticker),
    ["AAPL", "NVDA"],
  );
  assert.match(message(removeHolding(p, "w2", "MSFT")), /not in/);
  const msft = { ticker: "MSFT", value: 20, ...usd };
  assert.deepEqual(restoreHolding(removed, "w3", msft, 1), p);
  assert.deepEqual(
    restoreHolding(removed, "w3", msft, 99).wallets[2].holdings.map((h) => h.ticker),
    ["AAPL", "NVDA", "MSFT"],
  );
});

test("field edits apply to one wallet's cash or fees, refusing what decode would reject", () => {
  const p = three();
  const typed = (text: string) => ({ text });
  const cash = ok(editField(p, "walletAmount", typed("12,50"), "w3"));
  assert.equal(cash.wallets[2].amount, 12.5);
  assert.equal(cash.wallets[1].amount, 0);
  const fee = ok(editField(p, "buyFee", typed("0.4"), "w2"));
  assert.deepEqual(
    fee.wallets.map((w) => w.fees.buyFee),
    [0, 0.4, 0],
  );
  assert.equal(ok(editField(fee, "buyFee", typed(""), "w2")).wallets[1].fees.buyFee, 0);
  for (const [field, text, id] of [
    ["buyFee", "150", "w3"],
    ["sellFee", "100.5", "w3"],
    ["buyMinimum", "1e13", "w3"],
    ["sellMinimum", "-1", "w3"],
    ["walletAmount", "1e13", "w3"],
    ["walletAmount", "", "w3"],
    ["walletAmount", "1.234", "w3"],
    ["walletAmount", "1", "gone"],
  ] as const) {
    const edit = editField(p, field, typed(text), id);
    assert.match(message(edit), /The previous saved value is unchanged\./);
  }
});

const saved = (): unknown => ({
  homeCurrency: "ZAR",
  wallets: [
    {
      id: "a",
      name: "Main",
      currency: "ZAR",
      amount: 5,
      fees: { buyFee: 0.1, buyMinimum: 1, sellFee: 0.2, sellMinimum: 2 },
      holdings: [{ ticker: "NPN.JO", value: 100, currency: "ZAR" }],
    },
    { id: "b", name: "TFSA", currency: "ZAR", amount: 0, fees: zero, holdings: [] },
  ],
});

test("decode keeps the current shape and rejects malformed records", () => {
  assert.deepEqual(decodePortfolio(saved()), { ok: true, value: saved() });
  const withWallets = (wallets: unknown[]) => ({ ...(saved() as object), wallets });
  const [a, b] = (saved() as { wallets: Record<string, unknown>[] }).wallets;
  const bad: unknown[] = [
    null,
    [],
    withWallets([]),
    withWallets([a, { ...b, id: "a" }]),
    withWallets([a, { ...b, name: "main" }]),
    withWallets([a, { ...b, name: " TFSA" }]),
    withWallets([a, { ...b, name: "" }]),
    withWallets([{ ...a, currency: "BTC" }]),
    withWallets([{ ...a, amount: -1 }]),
    withWallets([{ ...a, fees: { buyFee: 100.5 } }]),
    withWallets([{ ...a, holdings: [{ ticker: "AAPL", value: 1, currency: "USD" }] }]),
    withWallets([{ ...a, holdings: [{ ticker: "aapl", value: 1, currency: "ZAR" }] }]),
    withWallets([
      {
        ...a,
        holdings: [
          { ticker: "A", value: 1, currency: "ZAR" },
          { ticker: "A", value: 2, currency: "ZAR" },
        ],
      },
    ]),
  ];
  for (const stored of bad) assert.equal(decodePortfolio(stored).ok, false, JSON.stringify(stored));
  // The same symbol in two wallets is allowed.
  const both = { ticker: "A", value: 1, currency: "ZAR" };
  assert.ok(
    decodePortfolio(
      withWallets([
        { ...a, holdings: [both] },
        { ...b, holdings: [both] },
      ]),
    ).ok,
  );
});

test("a record without a home currency takes the first wallet's currency", () => {
  const { homeCurrency: _gone, ...rest } = saved() as Record<string, unknown>;
  const [first] = (rest as { wallets: { currency: string }[] }).wallets;
  const record = { ...rest, wallets: [{ ...first, currency: "USD", holdings: [] }] };
  assert.equal(
    ok(decodePortfolio(record) as never as { ok: boolean; value: Portfolio }).homeCurrency,
    "USD",
  );
});

test("the previous shape migrates to one wallet per currency, named with its code", () => {
  // Wallets ZAR 5 and USD 2; holdings in ZAR, USD and EUR (EUR had no wallet, so it gets an empty one).
  const decoded = decodePortfolio({
    holdings: [
      { ticker: "NPN.JO", value: 100, currency: "ZAR" },
      { ticker: "AAPL", value: 10, currency: "USD", exchange: "NasdaqGS", type: "EQUITY" },
      { ticker: "SAP.DE", value: 7, currency: "EUR" },
      { ticker: "STX40.JO", value: 40, currency: "ZAR" },
    ],
    wallets: [
      { currency: "ZAR", amount: 5 },
      { currency: "USD", amount: 2 },
    ],
    fees: {
      ZAR: { buyFee: 0.5, buyMinimum: 1, sellFee: 0.4, sellMinimum: 2 },
      USD: { buyFee: 0.1, buyMinimum: 3, sellFee: 0.2, sellMinimum: 4 },
    },
  });
  assert.deepEqual(decoded, {
    ok: true,
    value: {
      homeCurrency: "ZAR",
      wallets: [
        {
          id: "wallet-ZAR",
          name: "ZAR",
          currency: "ZAR",
          amount: 5,
          fees: { buyFee: 0.5, buyMinimum: 1, sellFee: 0.4, sellMinimum: 2 },
          holdings: [
            { ticker: "NPN.JO", value: 100, currency: "ZAR" },
            { ticker: "STX40.JO", value: 40, currency: "ZAR" },
          ],
        },
        {
          id: "wallet-USD",
          name: "USD",
          currency: "USD",
          amount: 2,
          fees: { buyFee: 0.1, buyMinimum: 3, sellFee: 0.2, sellMinimum: 4 },
          holdings: [
            { ticker: "AAPL", value: 10, currency: "USD", exchange: "NasdaqGS", type: "EQUITY" },
          ],
        },
        {
          id: "wallet-EUR",
          name: "EUR",
          currency: "EUR",
          amount: 0,
          fees: zero,
          holdings: [{ ticker: "SAP.DE", value: 7, currency: "EUR" }],
        },
      ],
    },
  });
});

test("the earlier JSE record chains through both migrations", () => {
  const decoded = decodePortfolio({
    holdings: [{ ticker: "ETF5IT", value: 7 }],
    cashToInvest: 250,
    buyFee: 0.25,
    buyMinimum: 1,
    sellFee: 0.3,
    sellMinimum: 2,
    feeProfile: "retired",
  });
  assert.deepEqual(decoded, {
    ok: true,
    value: {
      homeCurrency: "ZAR",
      wallets: [
        {
          id: "wallet-ZAR",
          name: "ZAR",
          currency: "ZAR",
          amount: 250,
          fees: { buyFee: 0.25, buyMinimum: 1, sellFee: 0.3, sellMinimum: 2 },
          holdings: [{ ticker: "ETF5IT.JO", value: 7, currency: "ZAR" }],
        },
      ],
    },
  });
  const v1 = ok(
    decodePortfolio({ holdings: [], cash: 250, addedCash: 30 }) as never as {
      ok: boolean;
      value: Portfolio;
    },
  );
  assert.equal(v1.wallets[0].amount, 280);
  assert.deepEqual(v1.wallets[0].fees, zero);
  for (const stored of [
    { holdings: [{ ticker: "../BAD", value: 1 }] },
    { holdings: [{ ticker: "aaa", value: 1 }] },
    { holdings: [{ ticker: 5, value: 1 }] },
    { holdings: [], cashToInvest: -1 },
    { holdings: [], buyFee: -0.1 },
  ])
    assert.equal(decodePortfolio(stored).ok, false, JSON.stringify(stored));
});

test("storage migrates on load and saves the current shape", () => {
  const backing = memoryStorage({
    portfolio: JSON.stringify({
      holdings: [{ ticker: "AAPL", value: 3, currency: "USD" }],
      wallets: [{ currency: "USD", amount: 9 }],
      fees: { USD: { buyFee: 0.2, buyMinimum: 0, sellFee: 0, sellMinimum: 0 } },
    }),
  });
  const store = new PortfolioStorage(backing);
  const loaded = store.load(() => false);
  assert.deepEqual(
    loaded.wallets.map((w) => [w.id, w.name, w.amount, w.fees.buyFee, w.holdings.length]),
    [["wallet-USD", "USD", 9, 0.2, 1]],
  );
  assert.equal(loaded.homeCurrency, "USD");
  store.save(loaded);
  assert.deepEqual(JSON.parse(backing.getItem("portfolio")!), loaded);
});

test("csv reads wallet,symbol,currency,value and both earlier formats", () => {
  assert.deepEqual(
    parseHoldingsCsv(
      "wallet,symbol,currency,value\nMain,NPN.JO,ZAR,100\nUS,aapl,usd,10.5\nmain,STX40.JO,ZAR,4\n",
    ),
    {
      ok: true,
      value: [
        { wallet: "Main", ticker: "NPN.JO", currency: "ZAR", value: 100 },
        { wallet: "US", ticker: "AAPL", currency: "USD", value: 10.5 },
        { wallet: "main", ticker: "STX40.JO", currency: "ZAR", value: 4 },
      ],
    },
  );
  assert.deepEqual(parseHoldingsCsv("symbol,currency,value\nAAPL,USD,321\n"), {
    ok: true,
    value: [{ ticker: "AAPL", currency: "USD", value: 321 }],
  });
  assert.deepEqual(parseHoldingsCsv("ticker,value\nETF5IT,321\n"), {
    ok: true,
    value: [{ ticker: "ETF5IT.JO", currency: "ZAR", value: 321 }],
  });
});

test("csv rejects a wallet cell problem, naming the row", () => {
  const head = "wallet,symbol,currency,value\n";
  assert.match(message(parseHoldingsCsv(head + ",AAPL,USD,1\n")), /Row 2/);
  assert.match(message(parseHoldingsCsv(head + "Main,AAPL,USD,1\nmain,MSFT,ZAR,1\n")), /Row 3/);
  assert.match(message(parseHoldingsCsv(head + "Main,AAPL,USD,1\nMAIN,aapl,USD,2\n")), /Row 3/);
  assert.match(message(parseHoldingsCsv(head + "Main,AAPL,USD\n")), /Row 2/);
  assert.equal(parseHoldingsCsv(head + "Main,AAPL,USD,1\nOther,AAPL,USD,2\n").ok, true);
});

test("csv export groups by wallet name and round-trips through import", () => {
  const plain = { currency: "USD" };
  let p = ok(addHolding(three(), "w3", "BTC-USD", 999, plain));
  p = ok(addHolding(p, "w2", "NPN.JO", 1.5, { currency: "ZAR" }));
  p = ok(addHolding(p, "w3", "AAPL", 3, plain));
  const csv = holdingsCsv(p);
  assert.equal(
    csv,
    "wallet,symbol,currency,value\nTFSA,NPN.JO,ZAR,1.5\nUS,BTC-USD,USD,999\nUS,AAPL,USD,3\n",
  );
  const rows = ok(parseHoldingsCsv(csv));
  const back = ok(importHoldings(ok(removeAll(p)), rows, ids()));
  assert.deepEqual(back, p);
  for (const lead of ["=", "+", "-", "@"]) {
    const line = holdingsCsv({
      ...p,
      wallets: [
        {
          ...p.wallets[0],
          name: `${lead}X`,
          holdings: [{ ticker: "A", value: 1, currency: "ZAR" }],
        },
      ],
    }).split("\n")[1];
    assert.match(line, /^"?'/);
  }
});
const removeAll = (p: Portfolio) => ({
  ok: true as const,
  value: { ...p, wallets: p.wallets.map((w) => ({ ...w, holdings: [] })) },
});

test("import replaces holdings, creates wallets for unknown names and keeps cash and fees", () => {
  let p = ok(editField(emptyPortfolio(), "walletAmount", { text: "50" }, "wallet-ZAR"));
  p = ok(addHolding(p, "wallet-ZAR", "OLD.JO", 1, { currency: "ZAR" }));
  const rows = ok(
    parseHoldingsCsv(
      "wallet,symbol,currency,value\nzar,NPN.JO,ZAR,100\nRetirement,SAP.DE,EUR,7\nRetirement,VOD.L,EUR,3\n",
    ),
  );
  const next = ok(importHoldings(p, rows, ids("r1")));
  assert.deepEqual(
    next.wallets.map((w) => [w.id, w.name, w.currency, w.amount, w.holdings.map((h) => h.ticker)]),
    [
      ["wallet-ZAR", "ZAR", "ZAR", 50, ["NPN.JO"]],
      ["r1", "Retirement", "EUR", 0, ["SAP.DE", "VOD.L"]],
    ],
  );
  // Earlier formats go to the wallet of the row's currency, created when missing and named by it.
  const older = ok(
    importHoldings(
      p,
      ok(parseHoldingsCsv("symbol,currency,value\nAAPL,USD,2\nNPN.JO,ZAR,9\n")),
      ids("u1"),
    ),
  );
  assert.deepEqual(
    older.wallets.map((w) => [w.id, w.name, w.holdings.map((h) => h.ticker)]),
    [
      ["wallet-ZAR", "ZAR", ["NPN.JO"]],
      ["u1", "USD", ["AAPL"]],
    ],
  );
  // An existing wallet of that name in another currency refuses the file whole.
  const clash = ok(parseHoldingsCsv("wallet,symbol,currency,value\nZAR,AAPL,USD,2\n"));
  assert.match(message(importHoldings(p, clash, ids("x"))), /ZAR.*USD/);
  assert.equal(p.wallets[0].holdings.length, 1, "inputs are not mutated");
});

const record = (value: unknown) => JSON.stringify(value);
const yes = () => true;
const no = () => false;

test("storage loads an empty portfolio when nothing is saved, and round-trips saves", () => {
  const backing = memoryStorage();
  const store = new PortfolioStorage(backing);
  assert.deepEqual(store.load(no), emptyPortfolio());
  const portfolio = ok(addHolding(three(), "w3", "AAPL", 2, usd));
  assert.equal(store.save(portfolio), "saved");
  assert.deepEqual(new PortfolioStorage(backing).load(no), portfolio);
});

test("legacy records: declining keeps them, confirming removes them", () => {
  const legacy = {
    "portfolio-ZAR": record({ holdings: [{ ticker: "ETF5IT", value: 1 }], cash: 2 }),
    "portfolio-TFSA": record({ holdings: [], cash: 3 }),
  };
  const declined = memoryStorage({ ...legacy });
  const kept = new PortfolioStorage(declined);
  assert.deepEqual(kept.load(no), emptyPortfolio());
  assert.equal(kept.readOnlyReason, "");
  assert.ok(declined.getItem("portfolio-ZAR") && declined.getItem("portfolio-TFSA"));

  const confirmed = memoryStorage({ ...legacy });
  const removed = new PortfolioStorage(confirmed);
  assert.deepEqual(removed.load(yes), emptyPortfolio());
  assert.equal(confirmed.getItem("portfolio-ZAR"), null);
  assert.equal(confirmed.getItem("portfolio-TFSA"), null);
});

test("no confirmation is asked when there are no legacy records", () => {
  new PortfolioStorage(memoryStorage()).load(() => assert.fail("must not ask"));
});

test("failed legacy removal rolls back and goes read-only", () => {
  const legacy = { "portfolio-ZAR": "zar", "portfolio-TFSA": "tfsa" };
  const inner = memoryStorage({ ...legacy });
  const failing: KeyValueStore = {
    ...inner,
    removeItem(key) {
      if (key === "portfolio-TFSA") throw new Error("denied");
      inner.removeItem(key);
    },
  };
  const store = new PortfolioStorage(failing);
  store.load(yes);
  assert.match(store.readOnlyReason, /left in place/);
  assert.equal(inner.getItem("portfolio-ZAR"), "zar");
  assert.equal(inner.getItem("portfolio-TFSA"), "tfsa");
  assert.equal(store.save(emptyPortfolio()), "read-only");
  assert.equal(inner.getItem("portfolio"), null);
});

test("malformed or unparsable saved data goes read-only and is never overwritten", () => {
  for (const raw of ["{not json", record({ holdings: [{ ticker: 7, value: 1 }] })]) {
    const backing = memoryStorage({ portfolio: raw });
    const store = new PortfolioStorage(backing);
    assert.deepEqual(store.load(no), emptyPortfolio());
    assert.match(store.readOnlyReason, /could not be read/);
    assert.equal(store.save(emptyPortfolio()), "read-only");
    assert.equal(backing.getItem("portfolio"), raw);
  }
});

test("a rejected write reports failure and keeps the prior record", () => {
  const inner = memoryStorage();
  let reject = false;
  const store = new PortfolioStorage({
    ...inner,
    setItem(key, value) {
      if (reject) throw new DOMException("quota", "QuotaExceededError");
      inner.setItem(key, value);
    },
  });
  store.load(no);
  const first = emptyPortfolio();
  assert.equal(store.save(first), "saved");
  reject = true;
  assert.equal(store.save({ ...first, wallets: [{ currency: "ZAR", amount: 2 }] }), "failed");
  assert.deepEqual(JSON.parse(inner.getItem("portfolio")!), first);
  reject = false;
  assert.equal(store.save({ ...first, wallets: [{ currency: "ZAR", amount: 2 }] }), "saved");
});

test("unreadable storage (getItem throws) is read-only", () => {
  const store = new PortfolioStorage({
    getItem() {
      throw new Error("blocked");
    },
    setItem() {},
    removeItem() {},
  });
  store.load(no);
  assert.ok(store.readOnlyReason);
  assert.equal(store.save(emptyPortfolio()), "read-only");
});

test("a rejected write reports failure and keeps the prior record", () => {
  const inner = memoryStorage();
  let reject = false;
  const store = new PortfolioStorage({
    ...inner,
    setItem(key, value) {
      if (reject) throw new DOMException("quota", "QuotaExceededError");
      inner.setItem(key, value);
    },
  });
  store.load(no);
  const first = emptyPortfolio();
  assert.equal(store.save(first), "saved");
  reject = true;
  assert.equal(store.save({ ...first, wallets: [{ ...first.wallets[0], amount: 2 }] }), "failed");
  assert.deepEqual(JSON.parse(inner.getItem("portfolio")!), first);
  reject = false;
  assert.equal(store.save({ ...first, wallets: [{ ...first.wallets[0], amount: 2 }] }), "saved");
});

test("unreadable storage (getItem throws) is read-only", () => {
  const store = new PortfolioStorage({
    getItem() {
      throw new Error("blocked");
    },
    setItem() {},
    removeItem() {},
  });
  store.load(no);
  assert.ok(store.readOnlyReason);
  assert.equal(store.save(emptyPortfolio()), "read-only");
});
