import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { lowContrastText } from "./contrast.mjs";

// Needs the Vite server from docs/browser-testing.md.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const flat = (text) => text.replace(/\s+/g, " ").trim();

async function open(width, query = "") {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const external = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    external.push(url.href);
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(`${baseURL}/tests/harness/trade-table.html${query}`);
  await page.getByRole("heading", { name: "Proposed trades" }).waitFor();
  return { context, page, external };
}

try {
  for (const width of [320, 1440]) {
    const { context, page, external } = await open(width);
    const region = page.getByRole("region", { name: "Proposed trades" });
    // One section per wallet, each with its own table and steps from 1. Distance closed by each
    // wallet's trades (home value): JPY about 2.74m, ZAR 1.75m, USD 1.18m, so JPY, ZAR, USD.
    const headings = await region.getByRole("heading", { level: 4 }).allInnerTexts();
    assert.deepEqual(headings, ["JPY wallet", "ZAR wallet", "USD wallet"]);
    const section = (currency) => region.getByRole("region", { name: `${currency} wallet` });
    const tableOf = (currency) => section(currency).getByRole("table");
    const rowsOf = async (currency) =>
      (await tableOf(currency).locator("tbody tr").allInnerTexts()).map(flat);
    const head = (list) => list.map((r) => r.split(" ").slice(0, 3).join(" "));
    assert.deepEqual(head(await rowsOf("JPY")), ["1 Buy CCC"]);
    assert.deepEqual(head(await rowsOf("ZAR")), ["1 Buy AAA"]);
    assert.deepEqual(head(await rowsOf("USD")), ["1 Sell BBB", "2 Buy DDD"]);
    const rows = [...(await rowsOf("JPY")), ...(await rowsOf("ZAR")), ...(await rowsOf("USD"))];
    assert.deepEqual(await tableOf("USD").getByRole("columnheader").allInnerTexts(), [
      "Step and action",
      "Ticker",
      "Amount",
      "Fee",
    ]);
    assert.equal(
      flat(await region.locator("p.order-note").innerText()),
      "Place each wallet's trades in this order. If you stop part-way, your portfolio stays as balanced as it can be. In the trades below, pt means percentage points of your portfolio.",
    );
    assert.doesNotMatch(rows.join(" "), /Convert/);
    assert.equal(
      flat(await section("JPY").locator(".notes li").first().innerText()),
      "JPY buys are limited to the JP¥10,000 in your JPY wallet.",
    );
    assert.equal(
      flat(
        await section("USD")
          .locator(".notes li")
          .filter({ hasText: /buys are limited/ })
          .innerText(),
      ),
      "USD buys are limited to the US$28.45 in your USD wallet and sales.",
    );
    assert.match(rows[2], /^1 Sell BBB .*US\$28\.59.*US\$0\.14/, rows[2]);
    assert.match(rows[1], /^1 Buy AAA .*ZAR 1,324\.00.*ZAR 13\.24$/, rows[1]);
    assert.match(rows[0], /^1 Buy CCC .*JP¥9,950.*JP¥50$/, "whole yen, no decimals");
    assert.match(rows[3], /^2 Buy DDD .*US\$28\.31 US\$0\.14$/, rows[3]);
    // Per-wallet totals, each in its own currency.
    await page.evaluate(() =>
      document.querySelectorAll("details.totals").forEach((d) => (d.open = true)),
    );
    const group = (name) => region.getByRole("group", { name: `Trade totals ${name}` });
    const jpy = flat(await group("JPY").innerText());
    assert.match(jpy, /Purchases JP¥9,950 Buy fees JP¥50 Cash left over JP¥0/);
    const zar = flat(await group("ZAR").innerText());
    assert.match(zar, /Purchases ZAR 1,324\.00 Buy fees ZAR 13\.24 Cash left over ZAR 1,162\.76/);
    const usd = flat(await group("USD").innerText());
    assert.match(
      usd,
      /Sales US\$28\.59 Sell fees US\$0\.14 Purchases US\$28\.31 Buy fees US\$0\.14/,
    );
    // Fits the viewport; stays a table.
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(over <= 0, `page scrolls sideways by ${over}px at ${width}px`);
    const scrolls = await region.getByRole("table").evaluateAll((tables) =>
      Math.max(
        ...tables.map((t) => {
          const box = t.closest(".bx--data-table-content");
          return box.scrollWidth - box.clientWidth;
        }),
      ),
    );
    assert.ok(scrolls <= 0, `table scrolls by ${scrolls}px at ${width}px`);
    assert.deepEqual(await lowContrastText(page), [], "AAA contrast");
    // Keyboard: the export buttons are reachable and at least 44px.
    for (const button of await region.getByRole("button").all()) {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, `44px target: ${box.width}x${box.height}`);
    }
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => document.activeElement !== document.body));
    assert.deepEqual(external, [], "no external requests");
    await context.close();
  }

  console.log(
    "PASS per-wallet trade table: per-wallet totals in native currencies, 320/1440, contrast",
  );
} finally {
  await browser.close();
}
