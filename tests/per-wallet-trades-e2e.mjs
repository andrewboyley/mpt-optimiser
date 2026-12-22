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
    const table = region.getByRole("table");
    const rows = (await table.locator("tbody tr").allInnerTexts()).map(flat);
    assert.deepEqual(
      rows.map((r) => r.split(" ")[0]),
      ["Sell", "Convert", "Convert", "Buy", "Buy", "Buy"],
      `sells, conversions, then buys: ${rows}`,
    );
    assert.match(
      rows[1],
      /^Convert Convert ZAR 549\.00 \u2192 JP¥4,575 at 0\.12, fee ZAR 2\.75$/,
      rows[1],
    );
    assert.match(
      rows[2],
      /^Convert Convert ZAR 607\.97 \u2192 US\$32\.86 at 18\.5, fee ZAR 3\.04$/,
      rows[2],
    );
    assert.match(rows[0], /^Sell BBB .*US\$28\.59.*US\$1\.00/, rows[0]);
    assert.match(rows[4], /^Buy CCC .*JP¥14,525.*JP¥50$/, "whole yen, no decimals");
    // Per-wallet totals, each in its own currency.
    const group = (name) => region.getByRole("group", { name: `Trade totals ${name}` });
    const jpy = flat(await group("JPY").innerText());
    assert.match(
      jpy,
      /Purchases JP¥14,525 Buy fees JP¥50 Converted in JP¥4,575 Residual cash JP¥0/,
    );
    const zar = flat(await group("ZAR").innerText());
    assert.match(
      zar,
      /Converted out ZAR 1,156\.97 Conversion fees ZAR 5\.79 Residual cash ZAR 0\.00/,
    );
    const usd = flat(await group("USD").innerText());
    assert.match(
      usd,
      /Sales US\$28\.59 Sell fees US\$1\.00 Purchases US\$59\.45 Buy fees US\$1\.00/,
    );
    // Fits the viewport; stays a table.
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(over <= 0, `page scrolls sideways by ${over}px at ${width}px`);
    const scrolls = await table.evaluate((t) => {
      const box = t.closest(".bx--data-table-content");
      return box.scrollWidth - box.clientWidth;
    });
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

  // Conversion off: no conversion rows and nothing is claimed to move between wallets.
  const off = await open(390, "?conversion=off");
  const text = flat(await off.page.getByRole("region", { name: "Proposed trades" }).innerText());
  assert.doesNotMatch(text, /Convert/);
  assert.equal(
    await off.page.getByRole("region", { name: "Proposed trades" }).getByRole("group").count(),
    3,
  );
  await off.context.close();
  console.log(
    "PASS per-wallet trade table: conversion rows, per-wallet totals, 320/1440, contrast",
  );
} finally {
  await browser.close();
}
