import assert from "node:assert/strict";
import test from "node:test";
import { browserStorage, PortfolioStorage } from "../src/portfolio/index.ts";

test("blocked site data does not stop the app from starting", () => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("denied", "SecurityError");
    },
  });
  try {
    const store = new PortfolioStorage(browserStorage());
    assert.equal(store.load(() => false).wallets.length >= 0, true);
    assert.equal(store.save(store.load(() => false)), "failed");
  } finally {
    Reflect.deleteProperty(globalThis, "localStorage");
  }
});
