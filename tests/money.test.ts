import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney } from "../src/format.ts";
import { fromMinor, minorDigits, toMinor } from "../src/fees/money.ts";

test("decimals come from the currency", () => {
  assert.deepEqual(["USD", "JPY", "KWD"].map(minorDigits), [2, 0, 3]);
});

test("amounts are formatted in currency mode with the currency's own decimals", () => {
  assert.equal(formatMoney(1234.5, "USD"), "US$1,234.50");
  assert.equal(formatMoney(1235, "JPY"), "JP¥1,235");
  assert.equal(formatMoney(1234.5, "KWD"), "KWD\u00a01,234.500");
  assert.equal(formatMoney(0, "EUR"), "€0.00");
});

test("minor units round trip per currency", () => {
  assert.equal(toMinor(12.34, "USD"), 1234);
  assert.equal(toMinor(1235, "JPY"), 1235);
  assert.equal(toMinor(1.2345, "KWD"), 1235);
  assert.equal(fromMinor(1234, "USD"), 12.34);
  assert.equal(fromMinor(1235, "KWD"), 1.235);
  assert.equal(toMinor(1.005, "USD"), 101);
});

test("an amount beyond safe integer minor units is refused", () => {
  assert.throws(() => toMinor(1e15, "KWD"), /precision/);
});
