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
  memoryStorage,
  parseHoldingsCsv,
  removeHolding,
  removeWallet,
  restoreHolding,
  updateHolding,
  type KeyValueStore,
} from "../src/portfolio/index.ts";

const record = (value: unknown) => JSON.stringify(value);
const yes = () => true;
const no = () => false;
const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
const usd = { currency: "USD", exchange: "NasdaqGS", type: "EQUITY" };
const aapl = { ticker: "AAPL", value: 10, ...usd };
const okValue = <T>(result: { ok: boolean; value?: T; message?: string }) => {
  assert.ok(result.ok, result.message);
  return result.value as T;
};

test("a new portfolio has one empty default wallet and zero fees for it", () => {
  assert.deepEqual(emptyPortfolio(), {
    holdings: [],
    wallets: [{ currency: "ZAR", amount: 0 }],
    fees: { ZAR: zero },
  });
});

test("adding a holding stores the confirmed metadata and adds a wallet and fees for a new currency", () => {
  const added = okValue(addHolding(emptyPortfolio(), " aapl ", 10, usd));
  assert.deepEqual(added.holdings, [aapl]);
  assert.deepEqual(added.wallets, [
    { currency: "ZAR", amount: 0 },
    { currency: "USD", amount: 0 },
  ]);
  assert.deepEqual(Object.keys(added.fees), ["ZAR", "USD"]);
  const again = okValue(addHolding(added, "AAPL", 20, usd));
  assert.equal(again.wallets.length, 2);
});

test("holding rules: symbols, amounts and per-currency decimals", () => {
  const base = emptyPortfolio();
  for (const [symbol, amount] of [
    ["BTC-USD", 1],
    ["^GSPC", 1],
    ["EURUSD=X", 1],
    ["VOD.L", 1],
  ] as const)
    assert.ok(addHolding(base, symbol, amount, usd).ok, symbol);
  assert.equal(addHolding(base, "AAA", -1, usd).ok, false);
  assert.equal(addHolding(base, "AAA", null, usd).ok, false);
  assert.equal(addHolding(base, "AAA", NaN, usd).ok, false);
  assert.equal(addHolding(base, "../BAD", 1, usd).ok, false);
  assert.equal(addHolding(base, "AAA", 1e12 + 1, usd).ok, false);
  assert.equal(addHolding(base, "AAA", 1e12, usd).ok, true);
  assert.equal(addHolding(base, "AAA", 1.005, usd).ok, false);
  assert.equal(addHolding(base, "AAA", 1.5, { currency: "JPY" }).ok, false);
  assert.equal(addHolding(base, "AAA", 1.5, { currency: "usd" }).ok, false);
  assert.equal(base.holdings.length, 0, "inputs are not mutated");
});

test("update changes an existing holding's value; remove deletes it and keeps its wallet", () => {
  const start = okValue(addHolding(emptyPortfolio(), "AAPL", 10, usd));
  const updated = okValue(updateHolding(start, "aapl", 9));
  assert.equal(updated.holdings[0].value, 9);
  assert.equal(updateHolding(start, "MSFT", 1).ok, false);
  assert.equal(updateHolding(start, "AAPL", -1).ok, false);
  const removed = okValue(removeHolding(start, "AAPL"));
  assert.deepEqual(removed.holdings, []);
  assert.equal(removed.wallets.length, 2);
  assert.equal(removeHolding(start, "MSFT").ok, false);
});

test("wallets: add any known currency once, never crypto; remove all but the last and held ones", () => {
  const start = okValue(addHolding(emptyPortfolio(), "AAPL", 10, usd));
  const eur = okValue(addWallet(start, "EUR"));
  assert.deepEqual(
    eur.wallets.map((w) => w.currency),
    ["ZAR", "USD", "EUR"],
  );
  assert.deepEqual(eur.fees.EUR, zero);
  assert.equal(addWallet(eur, "EUR").ok, false);
  assert.equal(addWallet(eur, "BTC").ok, false);
  assert.equal(addWallet(eur, "eur").ok, false);
  assert.match(String((removeWallet(eur, "USD") as any).message), /held/);
  const noEur = okValue(removeWallet(eur, "EUR"));
  assert.equal("EUR" in noEur.fees, false);
  const onlyUsd = okValue(removeWallet(noEur, "ZAR"));
  assert.match(
    String((removeWallet(okValue(removeHolding(onlyUsd, "AAPL")), "USD") as any).message),
    /last/,
  );
});

test("decode keeps the saved shape and rejects malformed records", () => {
  const saved = {
    holdings: [aapl],
    wallets: [{ currency: "USD", amount: 5 }],
    fees: { USD: { buyFee: 0.1, buyMinimum: 1, sellFee: 0.2, sellMinimum: 2 } },
  };
  assert.deepEqual(decodePortfolio(saved), { ok: true, value: saved });
  const bad: unknown[] = [
    null,
    [],
    { ...saved, holdings: [{ ...aapl, ticker: 5 }] },
    { ...saved, holdings: [{ ...aapl, ticker: "../BAD" }] },
    { ...saved, holdings: [{ ...aapl, ticker: "aapl" }] },
    { ...saved, holdings: [{ ...aapl, value: -1 }] },
    { ...saved, holdings: [{ ...aapl, value: "1" }] },
    { ...saved, holdings: [{ ...aapl, value: 1e300 }] },
    { ...saved, holdings: [{ ...aapl, currency: "usd" }] },
    { ...saved, holdings: [aapl, aapl] },
    { ...saved, wallets: [{ currency: "BTC", amount: 1 }] },
    { ...saved, wallets: [{ currency: "USD", amount: -1 }] },
    {
      ...saved,
      wallets: [
        { currency: "USD", amount: 1 },
        { currency: "USD", amount: 2 },
      ],
    },
    { ...saved, wallets: [] },
    { ...saved, fees: { USD: { buyFee: 100.5 } } },
    { ...saved, fees: { usd: {} } },
  ];
  for (const stored of bad) assert.equal(decodePortfolio(stored).ok, false, JSON.stringify(stored));
});

test("decode settles the record: missing wallets for held currencies and missing fees appear as zeros", () => {
  const decoded = okValue(
    decodePortfolio({ holdings: [aapl], wallets: [{ currency: "ZAR", amount: 3 }], fees: {} }),
  );
  assert.deepEqual(decoded.wallets, [
    { currency: "ZAR", amount: 3 },
    { currency: "USD", amount: 0 },
  ]);
  assert.deepEqual(decoded.fees, { ZAR: zero, USD: zero });
});

test("an earlier record is JSE data: tickers get .JO and ZAR, cash becomes the ZAR wallet, fees become ZAR fees", () => {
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
      holdings: [{ ticker: "ETF5IT.JO", value: 7, currency: "ZAR" }],
      wallets: [{ currency: "ZAR", amount: 250 }],
      fees: { ZAR: { buyFee: 0.25, buyMinimum: 1, sellFee: 0.3, sellMinimum: 2 } },
    },
  });
  const v1 = okValue(decodePortfolio({ holdings: [], cash: 250, addedCash: 30 }));
  assert.deepEqual(v1.wallets, [{ currency: "ZAR", amount: 280 }]);
  assert.deepEqual(v1.fees, { ZAR: zero });
  for (const stored of [
    { holdings: [{ ticker: "../BAD", value: 1 }] },
    { holdings: [{ ticker: "aaa", value: 1 }] },
    { holdings: [{ ticker: 5, value: 1 }] },
    { holdings: [], cashToInvest: -1 },
    { holdings: [], buyFee: -0.1 },
  ])
    assert.equal(decodePortfolio(stored).ok, false, JSON.stringify(stored));
});

test("csv parses the current header, quoting, BOM and CRLF", () => {
  const holdings = [
    { ticker: "AAPL", value: 321, currency: "USD" },
    { ticker: "VOD.L", value: 44.5, currency: "GBP" },
  ];
  assert.deepEqual(parseHoldingsCsv("symbol,currency,value\nAAPL,USD,321\nVOD.L,GBP,44.5\n"), {
    ok: true,
    value: holdings,
  });
  assert.deepEqual(
    parseHoldingsCsv('\uFEFFSymbol,Currency,Value (any)\r\n"aapl",usd,321\r\nVOD.L,GBP,44.5'),
    {
      ok: true,
      value: holdings,
    },
  );
  assert.deepEqual(parseHoldingsCsv("symbol,currency,value\n"), { ok: true, value: [] });
});

test("csv reads the earlier ticker,value and amount formats as JSE data", () => {
  const holdings = [
    { ticker: "ETF5IT.JO", value: 321, currency: "ZAR" },
    { ticker: "STX40.JO", value: 44, currency: "ZAR" },
  ];
  for (const text of [
    "ticker,value\nETF5IT,321\nSTX40,44\n",
    'Ticker,Amount\r\n"etf5it.jo",321\r\nSTX40,44',
    ",amount\nETF5IT,321\nSTX40,44\n",
  ])
    assert.deepEqual(parseHoldingsCsv(text), { ok: true, value: holdings }, text);
});

test("csv rejects bad files whole, naming the row", () => {
  const message = (text: string) => String((parseHoldingsCsv(text) as any).message);
  const head = "symbol,currency,value\n";
  assert.match(message(head + "AAPL,USD,-1\n"), /Row 2/);
  assert.match(message(head + "AAPL,USD,1\n../BAD,USD,12\n"), /Row 3/);
  assert.match(message(head + "AAPL,USD,1\nAAPL,USD,2\n"), /Row 3/);
  assert.match(message(head + "AAPL,USD\n"), /Row 2/);
  assert.match(message(head + "AAPL,usdx,1\n"), /Row 2/);
  assert.match(message(head + "AAPL,BTC,1\n"), /Row 2/);
  assert.match(message(head + "AAPL,JPY,1.5\n"), /Row 2/);
  assert.match(message(head + "AAPL,USD,Infinity\n"), /Row 2/);
  assert.match(message('symbol,currency,value\n"AAPL,USD,1\n'), /quoting/);
  assert.match(message("name,value\nAAA,1\n"), /Expected/);
  assert.match(message(""), /Expected/);
  for (const amount of ["0x10", "0b11", "1e3", "+5", "1.234", "1e12", "99999999999999"])
    assert.equal(parseHoldingsCsv(`${head}AAPL,USD,${amount}\n`).ok, false, amount);
  assert.ok(parseHoldingsCsv(`${head}AAPL,USD,1000000000000\n`).ok);
});

test("csv import caps rows and bytes with a clear error", () => {
  const rows = Array.from({ length: 200_000 }, (_, i) => `A${i},USD,1`).join("\n");
  assert.match(
    String((parseHoldingsCsv(`symbol,currency,value\n${rows}`) as any).message),
    /too large|too many/,
  );
  const few = Array.from({ length: 501 }, (_, i) => `A${i},USD,1`).join("\n");
  assert.match(
    String((parseHoldingsCsv(`symbol,currency,value\n${few}`) as any).message),
    /too many rows/,
  );
});

test("csv export round-trips and carries no wallets or fees", () => {
  const holdings = [
    { ticker: "BTC-USD", value: 999, currency: "USD" },
    { ticker: "AAA.B", value: 1.5, currency: "EUR" },
  ];
  assert.equal(holdingsCsv(holdings), "symbol,currency,value\nBTC-USD,USD,999\nAAA.B,EUR,1.5\n");
  assert.equal(holdingsCsv([]), "symbol,currency,value\n");
  assert.deepEqual(parseHoldingsCsv(holdingsCsv(holdings)), { ok: true, value: holdings });
});

test("csv export neutralises formula-prefixed cells", () => {
  for (const lead of ["=", "+", "-", "@", "\t", "\r", "\n"]) {
    const line = holdingsCsv([{ ticker: `${lead}CMD`, value: 1, currency: "USD" }]).split("\n")[1];
    assert.match(line, /^"?'/, JSON.stringify(lead));
  }
});

test("storage loads an empty portfolio when nothing is saved, and round-trips saves", () => {
  const backing = memoryStorage();
  const store = new PortfolioStorage(backing);
  assert.deepEqual(store.load(no), emptyPortfolio());
  const portfolio = okValue(addHolding(emptyPortfolio(), "AAPL", 2, usd));
  assert.equal(store.save(portfolio), "saved");
  assert.deepEqual(new PortfolioStorage(backing).load(no), portfolio);
});

test("an earlier record migrates on load and saves in the new shape", () => {
  const backing = memoryStorage({
    portfolio: record({ holdings: [{ ticker: "NPN", value: 5 }], cash: 250, addedCash: 30 }),
  });
  const store = new PortfolioStorage(backing);
  const loaded = store.load(no);
  assert.deepEqual(loaded.wallets, [{ currency: "ZAR", amount: 280 }]);
  assert.equal(loaded.holdings[0].ticker, "NPN.JO");
  store.save(loaded);
  assert.deepEqual(JSON.parse(backing.getItem("portfolio")!), loaded);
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

test("a portfolio cannot exceed its holdings cap", () => {
  const holdings = Array.from({ length: 501 }, (_, i) => ({
    ticker: `A${i}`,
    value: 1,
    currency: "ZAR",
  }));
  assert.equal(decodePortfolio({ ...emptyPortfolio(), holdings }).ok, false);
  let portfolio = emptyPortfolio();
  for (let i = 0; i < 500; i++)
    portfolio = okValue(addHolding(portfolio, `A${i}`, 1, { currency: "ZAR" }));
  assert.equal(addHolding(portfolio, "ZZZ", 1, { currency: "ZAR" }).ok, false);
  assert.equal(addHolding(portfolio, "A1", 2, { currency: "ZAR" }).ok, true);
});

test("restoreHolding puts a removed holding back at its old position", () => {
  let start = emptyPortfolio();
  for (const [ticker, value] of [
    ["AAA", 1],
    ["BBB", 2],
    ["CCC", 3],
  ] as const)
    start = okValue(addHolding(start, ticker, value, { currency: "ZAR" }));
  const removed = okValue(removeHolding(start, "BBB"));
  const bbb = { ticker: "BBB", value: 2, currency: "ZAR" };
  assert.deepEqual(restoreHolding(removed, bbb, 1), start);
  assert.deepEqual(
    restoreHolding(removed, bbb, 99).holdings.map((h) => h.ticker),
    ["AAA", "CCC", "BBB"],
  );
});

test("field edits: wallet amount and fees per currency, refusing what decode would reject", () => {
  const start = okValue(addHolding(emptyPortfolio(), "AAPL", 10, usd));
  const typed = (text: string) => ({ text });
  const wallet = okValue(editField(start, "walletAmount", typed("12,50"), "USD"));
  assert.deepEqual(wallet.wallets[1], { currency: "USD", amount: 12.5 });
  const fee = okValue(editField(start, "buyFee", typed("0.4"), "USD"));
  assert.equal(fee.fees.USD.buyFee, 0.4);
  assert.equal(fee.fees.ZAR.buyFee, 0);
  assert.equal(okValue(editField(fee, "buyFee", typed(""), "USD")).fees.USD.buyFee, 0);
  for (const [field, text, currency] of [
    ["buyFee", "150", "USD"],
    ["sellFee", "100.5", "USD"],
    ["buyMinimum", "1e13", "USD"],
    ["sellMinimum", "-1", "USD"],
    ["walletAmount", "1e13", "USD"],
    ["walletAmount", "", "USD"],
    ["walletAmount", "-1", "USD"],
    ["walletAmount", "1.234", "USD"],
    ["walletAmount", "1", "EUR"],
  ] as const) {
    const edit = editField(start, field, typed(text), currency);
    assert.equal(edit.ok, false, `${field} ${text}`);
    assert.match(edit.ok ? "" : edit.message, /The previous saved value is unchanged\./);
  }
});

test("any Yahoo symbol up to 32 characters is accepted; junk is not", () => {
  const base = emptyPortfolio();
  for (const symbol of ["^GSPC", "EURUSD=X", "GC=F", "A".repeat(32)])
    assert.ok(addHolding(base, symbol, 1, usd).ok, symbol);
  for (const symbol of ["A".repeat(33), "A B", "../X", "", "A/B", "=X"])
    assert.equal(addHolding(base, symbol, 1, usd).ok, false, symbol);
  assert.ok(addHolding(base, " gc=f ", 1, usd).ok, "trimmed and upper-cased");
  assert.deepEqual(parseHoldingsCsv("symbol,currency,value\n^GSPC,USD,1\nGC=F,usd,2\n"), {
    ok: true,
    value: [
      { ticker: "^GSPC", value: 1, currency: "USD" },
      { ticker: "GC=F", value: 2, currency: "USD" },
    ],
  });
});
