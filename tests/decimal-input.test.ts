import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseAmount, parseDecimal } from "../src/portfolio/rules.ts";
import { addHolding, parseHoldingsCsv, editField, emptyPortfolio } from "../src/portfolio/index.ts";

test("parseDecimal accepts a dot or a comma as the decimal point, and space grouping", () => {
  const ok: [string, number][] = [
    ["1234.50", 1234.5],
    ["1234,50", 1234.5],
    ["1 234,50", 1234.5],
    ["1\u00A0234,50", 1234.5],
    ["1\u202F234.5", 1234.5],
    ["1 234 567", 1234567],
    ["  42  ", 42],
    ["0", 0],
    ["0,5", 0.5],
    ["1234,", 1234],
    ["1234.", 1234],
  ];
  for (const [text, value] of ok) assert.equal(parseDecimal(text), value, JSON.stringify(text));
});

test("parseDecimal refuses ambiguous or unsupported forms instead of guessing", () => {
  for (const text of [
    "1,234.50",
    "1.234,50",
    "1,234",
    "1,234,567",
    "1.234.567",
    "",
    "   ",
    "-5",
    "+5",
    "1e5",
    "0x10",
    "R8000",
    "R 8 000,50",
    "abc",
    "12 34",
    "1 23,4",
    "1234,567",
    "1.234",
    ",5",
    "NaN",
    "Infinity",
  ])
    assert.equal(parseDecimal(text), undefined, JSON.stringify(text));
});

test("parseDecimal limits decimals; rates may use four, and comma plus three digits stays ambiguous", () => {
  assert.equal(parseDecimal("0.0275", 4), 0.0275);
  assert.equal(parseDecimal("0,0275", 4), 0.0275);
  assert.equal(parseDecimal("1,234", 4), undefined);
  assert.equal(parseDecimal("1.23456", 4), undefined);
});

test("parseAmount applies the market cap on top of the decimal rules", () => {
  assert.equal(parseAmount("1234,50"), 1234.5);
  assert.equal(parseAmount("10000000000"), 1e10);
  assert.equal(parseAmount("10000000001"), undefined);
  assert.equal(parseAmount("1,234.50"), undefined);
});

test("field edits read a typed decimal comma as cents, never as thousands", () => {
  const start = emptyPortfolio();
  const cash = editField(start, "cashToInvest", { text: "1234,50" });
  assert.deepEqual(cash.ok && cash.value.cashToInvest, 1234.5);
  const rate = editField(start, "buyFee", { text: "0,25" });
  assert.deepEqual(rate.ok && rate.value.buyFee, 0.25);
  const ambiguous = editField(start, "cashToInvest", { text: "1,234.50" });
  assert.equal(ambiguous.ok, false);
  assert.match(ambiguous.ok ? "" : ambiguous.message, /like 1234\.50/);
  assert.match(ambiguous.ok ? "" : ambiguous.message, /previous saved value is unchanged/);
  const negative = editField(start, "cashToInvest", { text: "-5" });
  assert.match(negative.ok ? "" : negative.message, /non-negative/);
});

test("csv accepts decimal commas and rejects ambiguous amounts naming the row", () => {
  assert.deepEqual(parseHoldingsCsv('ticker,value\nAAA,"1234,50"\nBBB,"1 234,5"\n'), {
    ok: true,
    value: [
      { ticker: "AAA", value: 1234.5 },
      { ticker: "BBB", value: 1234.5 },
    ],
  });
  const bad = parseHoldingsCsv('ticker,value\nAAA,"1,234.50"\n');
  assert.equal(bad.ok, false);
  assert.match(bad.ok ? "" : bad.message, /Row 2.*1,234\.50.*like 1234\.50/);
});

test("csv tolerates semicolons, unit headers, blank lines and names the real problem", () => {
  const want = {
    ok: true,
    value: [
      { ticker: "AAA", value: 1234.5 },
      { ticker: "BBB", value: 10 },
    ],
  };
  assert.deepEqual(
    parseHoldingsCsv("Ticker;Value (ZAR)\r\nAAA;1234,50\r\n\r\nBBB;10\r\n\r\n"),
    want,
  );
  assert.deepEqual(parseHoldingsCsv('Ticker,Value (ZAR)\n\nAAA,"1 234,50"\nBBB,10\n'), want);
  const dup = parseHoldingsCsv("ticker,value\nAAA,1\nAAA,2\n");
  assert.match(dup.ok ? "" : dup.message, /Row 3: AAA is listed twice/);
  const prefixed = parseHoldingsCsv("ticker,value\nAAA,R8000\n");
  assert.match(prefixed.ok ? "" : prefixed.message, /Row 2: "R8000" is not a valid value/);
  const unquoted = parseHoldingsCsv("ticker,value\nAAA,1234,50\n");
  assert.match(unquoted.ok ? "" : unquoted.message, /Row 2.*quotes/);
});

test("a .JO suffix is dropped on entry and import; the provider adds it once", () => {
  const added = addHolding(emptyPortfolio(), "stx40.jo", 5);
  assert.deepEqual(added.ok && added.value.holdings, [{ ticker: "STX40", value: 5 }]);
  const csv = parseHoldingsCsv("ticker,value\nSTX40.JO,5\n");
  assert.deepEqual(csv.ok && csv.value, [{ ticker: "STX40", value: 5 }]);
  assert.equal(addHolding(emptyPortfolio(), ".JO", 5).ok, false);
});
