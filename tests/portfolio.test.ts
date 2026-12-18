import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  PortfolioStorage,
  addHolding,
  decodePortfolio,
  editField,
  emptyPortfolio,
  holdingsCsv,
  memoryStorage,
  parseHoldingsCsv,
  removeHolding,
  restoreHolding,
  setCashToInvest,
  updateHolding,
  type KeyValueStore,
} from "../src/portfolio/index.ts";

const record = (value: unknown) => JSON.stringify(value);
const yes = () => true;
const no = () => false;

test("decode migrates v1 cash fields and keeps fee settings", () => {
  const result = decodePortfolio({
    holdings: [],
    cash: 250,
    addedCash: 30,
    buyFee: 0.25,
  });
  assert.deepEqual(result, {
    ok: true,
    value: {
      holdings: [],
      buyFee: 0.25,
      buyMinimum: 0,
      sellFee: 0,
      sellMinimum: 0,
      cashToInvest: 280,
    },
  });
});

test("decode rejects malformed records", () => {
  const bad: unknown[] = [
    null,
    [],
    { holdings: [{ ticker: 5, value: 1 }] },
    { holdings: [{ ticker: "../BAD", value: 1 }] },
    { holdings: [{ ticker: "aaa", value: 1 }] },
    { holdings: [{ ticker: "AAA", value: -1 }] },
    { holdings: [{ ticker: "AAA", value: "1" }] },
    {
      holdings: [
        { ticker: "AAA", value: 1 },
        { ticker: "AAA", value: 2 },
      ],
    },
    { holdings: [], cashToInvest: -1 },
    { holdings: [], cashToInvest: "5" },
    { holdings: [], buyFee: -0.1 },
  ];
  for (const stored of bad) assert.equal(decodePortfolio(stored).ok, false, JSON.stringify(stored));
});

test("holding rules: one non-negative amount rule and ticker normalisation", () => {
  const base = emptyPortfolio();
  const added = addHolding(base, " etf5it ", 10);
  assert.deepEqual(added.ok && added.value.holdings, [{ ticker: "ETF5IT", value: 10 }]);
  assert.equal(addHolding(base, "AAA", -1).ok, false);
  assert.equal(addHolding(base, "AAA", null).ok, false);
  assert.equal(addHolding(base, "AAA", NaN).ok, false);
  assert.equal(addHolding(base, "../BAD", 1).ok, false);
  assert.equal(setCashToInvest(base, -1).ok, false);
  assert.equal(setCashToInvest(base, 0).ok, true);
  assert.equal(base.holdings.length, 0, "inputs are not mutated");
});

test("update changes an existing holding's value; remove deletes it", () => {
  const start = { holdings: [{ ticker: "AAA", value: 1 }], cashToInvest: 5 };
  const updated = updateHolding(start, "aaa", 9);
  assert.deepEqual(updated.ok && updated.value, {
    holdings: [{ ticker: "AAA", value: 9 }],
    cashToInvest: 5,
  });
  assert.equal(updateHolding(start, "BBB", 1).ok, false);
  assert.equal(updateHolding(start, "AAA", -1).ok, false);
  const removed = removeHolding(start, "AAA");
  assert.deepEqual(removed.ok && removed.value, {
    holdings: [],
    cashToInvest: 5,
  });
  assert.equal(removeHolding(start, "BBB").ok, false);
  assert.equal(start.holdings.length, 1);
});

test("csv parses both header styles, quoting, BOM and CRLF", () => {
  const holdings = [
    { ticker: "ETF5IT", value: 321 },
    { ticker: "STX40", value: 44 },
  ];
  assert.deepEqual(parseHoldingsCsv("ticker,value\nETF5IT,321\nSTX40,44\n"), {
    ok: true,
    value: holdings,
  });
  assert.deepEqual(parseHoldingsCsv('\uFEFFTicker,Amount\r\n"etf5it",321\r\nSTX40,44'), {
    ok: true,
    value: holdings,
  });
  assert.deepEqual(parseHoldingsCsv(",amount\nETF5IT,321\nSTX40,44\n"), {
    ok: true,
    value: holdings,
  });
  assert.deepEqual(parseHoldingsCsv("ticker,value\n"), { ok: true, value: [] });
});

test("csv rejects bad files whole, naming the row", () => {
  const row = (text: string) => parseHoldingsCsv(text);
  assert.match(String((row("ticker,amount\nSTXEMG,-1\n") as any).message), /Row 2/);
  assert.match(String((row("ticker,value\nSTXWDM,22\n../UNKNOWN,12\n") as any).message), /Row 3/);
  assert.match(String((row("ticker,value\nAAA,1\nAAA,2\n") as any).message), /Row 3/);
  assert.match(String((row("ticker,value\nAAA,1,2\n") as any).message), /Row 2/);
  assert.match(String((row("ticker,value\nAAA,\n") as any).message), /Row 2/);
  assert.match(String((row("ticker,value\nAAA,Infinity\n") as any).message), /Row 2/);
  assert.match(String((row('ticker,value\n"AAA,1\n') as any).message), /quoting/);
  assert.match(String((row('ticker,value\nA"A,1\n') as any).message), /quoting|Row 2/);
  assert.match(String((row("symbol,value\nAAA,1\n") as any).message), /Expected/);
  assert.match(String((row("") as any).message), /Expected/);
});

test("csv export round-trips", () => {
  const holdings = [
    { ticker: "STXNDQ", value: 999 },
    { ticker: "AAA.B", value: 1.5 },
  ];
  assert.equal(holdingsCsv(holdings), "ticker,value\nSTXNDQ,999\nAAA.B,1.5\n");
  assert.equal(holdingsCsv([]), "ticker,value\n");
  assert.deepEqual(parseHoldingsCsv(holdingsCsv(holdings)), {
    ok: true,
    value: holdings,
  });
});

test("storage loads an empty portfolio when nothing is saved, and round-trips saves", () => {
  const backing = memoryStorage();
  const store = new PortfolioStorage(backing);
  assert.deepEqual(store.load(no), emptyPortfolio());
  const portfolio = {
    holdings: [{ ticker: "AAA", value: 2 }],
    cashToInvest: 3,
    buyFee: 0.1,
    buyMinimum: 1,
    sellFee: 0.2,
    sellMinimum: 2,
  };
  assert.equal(store.save(portfolio), "saved");
  assert.deepEqual(new PortfolioStorage(backing).load(no), portfolio);
});

test("v1 record migrates on load and saves one cash value", () => {
  const backing = memoryStorage({
    portfolio: record({ holdings: [], cash: 250, addedCash: 30 }),
  });
  const store = new PortfolioStorage(backing);
  const loaded = store.load(no);
  assert.equal(loaded.cashToInvest, 280);
  store.save(loaded);
  const saved = JSON.parse(backing.getItem("portfolio")!);
  assert.deepEqual(saved, { ...emptyPortfolio(), cashToInvest: 280 });
});

test("legacy records: declining keeps them, confirming removes them", () => {
  const legacy = {
    "portfolio-ZAR": record({
      holdings: [{ ticker: "ETF5IT", value: 1 }],
      cash: 2,
    }),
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
    assert.equal(store.save({ holdings: [], cashToInvest: 9 }), "read-only");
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
  const first = { holdings: [], cashToInvest: 1 };
  assert.equal(store.save(first), "saved");
  reject = true;
  assert.equal(store.save({ holdings: [], cashToInvest: 2 }), "failed");
  assert.deepEqual(JSON.parse(inner.getItem("portfolio")!), first);
  reject = false;
  assert.equal(store.save({ holdings: [], cashToInvest: 2 }), "saved");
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

test("csv rejects hex, binary, exponent, signed and over-cap amounts", () => {
  for (const amount of ["0x10", "0b11", "1e3", "1e308", "+5", "1.234", "1e10", "99999999999"])
    assert.equal(parseHoldingsCsv(`ticker,value\nAAA,${amount}\n`).ok, false, amount);
  assert.deepEqual(parseHoldingsCsv("ticker,value\nAAA,10000000000\n").ok, true);
});

test("csv import caps rows and bytes with a clear error", () => {
  const rows = Array.from({ length: 200_000 }, (_, i) => `A${i},1`).join("\n");
  const result = parseHoldingsCsv(`ticker,value\n${rows}`);
  assert.match(String((result as any).message), /too large|too many/);
  const few = Array.from({ length: 501 }, (_, i) => `A${i},1`).join("\n");
  assert.match(String((parseHoldingsCsv(`ticker,value\n${few}`) as any).message), /too many rows/);
});

test("amounts above the market cap are rejected everywhere", () => {
  const cap = 1e10;
  assert.equal(setCashToInvest(emptyPortfolio(), cap + 1).ok, false);
  assert.equal(addHolding(emptyPortfolio(), "AAA", 1e300).ok, false);
  assert.equal(decodePortfolio({ holdings: [{ ticker: "AAA", value: 1e300 }] }).ok, false);
  assert.equal(decodePortfolio({ holdings: [], buyFee: 100.5 }).ok, false);
});

test("a portfolio cannot exceed its holdings cap", () => {
  const holdings = Array.from({ length: 501 }, (_, i) => ({
    ticker: `A${i}`,
    value: 1,
  }));
  assert.equal(decodePortfolio({ holdings }).ok, false);
  let portfolio = emptyPortfolio();
  for (let i = 0; i < 500; i++) {
    const added = addHolding(portfolio, `A${i}`, 1);
    assert.ok(added.ok);
    portfolio = added.value;
  }
  assert.equal(addHolding(portfolio, "ZZZ", 1).ok, false);
  assert.equal(addHolding(portfolio, "A1", 2).ok, true);
});

test("csv export neutralises formula-prefixed cells", () => {
  for (const lead of ["=", "+", "-", "@", "\t", "\r", "\n"]) {
    const line = holdingsCsv([{ ticker: `${lead}CMD`, value: 1 }]).split("\n")[1];
    assert.match(line, /^"?'/, JSON.stringify(lead));
  }
});

test("restoreHolding puts a removed holding back at its old position", () => {
  const start = {
    ...emptyPortfolio(),
    holdings: [
      { ticker: "AAA", value: 1 },
      { ticker: "BBB", value: 2 },
      { ticker: "CCC", value: 3 },
    ],
  };
  const removed = removeHolding(start, "BBB");
  assert.ok(removed.ok);
  assert.deepEqual(restoreHolding(removed.value, { ticker: "BBB", value: 2 }, 1), start);
  const last = restoreHolding(removed.value, { ticker: "BBB", value: 2 }, 99);
  assert.deepEqual(
    last.holdings.map((h) => h.ticker),
    ["AAA", "CCC", "BBB"],
  );
});

test("field edits refuse values that decode would reject, so a saved record always reloads", () => {
  const start = { holdings: [], cashToInvest: 5, buyFee: 0.4 };
  const typed = (text: string) => ({ text });
  for (const [field, text] of [
    ["buyFee", "150"],
    ["sellFee", "100.5"],
    ["buyMinimum", "1e11"],
    ["sellMinimum", "-1"],
    ["cashToInvest", "1e11"],
    ["cashToInvest", ""],
    ["cashToInvest", "-1"],
  ] as const) {
    const edit = editField(start, field, typed(text));
    assert.equal(edit.ok, false, `${field} ${text}`);
    assert.match(edit.ok ? "" : edit.message, /The previous saved value is unchanged\./);
  }
  assert.equal(editField(start, "buyFee", typed("1x")).ok, false);
  const accepted = editField(start, "buyFee", typed("100"));
  assert.ok(accepted.ok);
  const backing = memoryStorage();
  const store = new PortfolioStorage(backing);
  store.save(accepted.ok ? accepted.value : start);
  assert.equal(new PortfolioStorage(backing).load(no).buyFee, 100);
});

test("a new portfolio and a record without fees have zero fees", () => {
  const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
  assert.deepEqual(emptyPortfolio(), {
    holdings: [],
    cashToInvest: 0,
    ...zero,
  });
  assert.deepEqual(decodePortfolio({ holdings: [] }), {
    ok: true,
    value: { holdings: [], cashToInvest: 0, ...zero },
  });
});

test("an empty fee field resets it to zero", () => {
  const start = { ...emptyPortfolio(), buyFee: 0.4, sellMinimum: 7 };
  const typed = (text: string) => ({ text });
  const cleared = editField(start, "sellMinimum", typed(""));
  assert.deepEqual(cleared.ok && cleared.value, { ...start, sellMinimum: 0 });
});
