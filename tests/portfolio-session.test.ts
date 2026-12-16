import { test } from "node:test";
import { strict as assert } from "node:assert";
import { PortfolioSession, PortfolioStorage, memoryStorage } from "../src/portfolio/index.ts";

const fresh = () => {
  const backing = memoryStorage();
  const session = new PortfolioSession(new PortfolioStorage(backing));
  session.load(() => false);
  return { backing, session, reload: () => new PortfolioStorage(backing).load(() => false) };
};
const yes = () => true;
const no = () => false;

test("add saves, replaces only after confirmation, and refuses invalid input without saving", () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.add("STX40", 10, no), { status: "saved" });
  assert.deepEqual(session.add("STX40", 20, no), { status: "declined" });
  assert.equal(reload().holdings[0].value, 10);
  assert.deepEqual(session.add("STX40", 20, yes), { status: "saved" });
  assert.equal(reload().holdings[0].value, 20);
  const bad = session.add("STX40", -1, yes);
  assert.equal(bad.status, "invalid");
  assert.equal(reload().holdings[0].value, 20);
});

test("remove then undo restores the holding at its position and saves", () => {
  const { session, reload } = fresh();
  session.add("AAA", 1, yes);
  session.add("BBB", 2, yes);
  session.add("CCC", 3, yes);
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

test("clear and replaceAll save and drop the undo", () => {
  const { session, reload } = fresh();
  session.add("AAA", 1, yes);
  session.remove("AAA");
  session.clear();
  assert.equal(session.removed, undefined);
  session.replaceAll([{ ticker: "ZZZ", value: 5 }]);
  assert.equal(reload().holdings[0].ticker, "ZZZ");
});

test("field edits save valid values and leave the record untouched when refused", () => {
  const { session, reload } = fresh();
  assert.deepEqual(session.edit("buyFee", { text: "0.4", badInput: false }), { status: "saved" });
  const refused = session.edit("buyFee", { text: "150", badInput: false });
  assert.equal(refused.status, "invalid");
  assert.equal(session.portfolio.buyFee, 0.4);
  assert.equal(reload().buyFee, 0.4);
});

test("a failing store reports failed and a read-only store reports read-only", () => {
  const failing = {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {
      throw new Error("full");
    },
  };
  const session = new PortfolioSession(new PortfolioStorage(failing));
  session.load(() => false);
  assert.deepEqual(session.add("AAA", 1, yes), { status: "failed" });
  const broken = new PortfolioSession(new PortfolioStorage(memoryStorage({ portfolio: "{" })));
  broken.load(() => false);
  assert.ok(broken.readOnlyReason);
  assert.deepEqual(broken.add("AAA", 1, yes), { status: "read-only" });
});
