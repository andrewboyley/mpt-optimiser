import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";

// Symbol search in the add-holding box, with /api/search stubbed. Needs the Vite server.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], {
  encoding: "utf8",
}).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

const results = [
  {
    symbol: "NPN.JO",
    name: "NASPERS-N",
    exchange: "Johannesburg Stock Exchange",
    type: "Equity",
  },
  {
    symbol: "BTC-USD",
    name: "Bitcoin USD",
    exchange: "CCC",
    type: "Cryptocurrency",
  },
];
const ok = { status: 200, body: JSON.stringify({ results }) };

async function openApp({ width = 1280, search = ok } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
  });
  const external = [];
  const queries = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname === "/api/search") {
      queries.push(url.searchParams.get("q"));
      return route.fulfill({ ...search, contentType: "application/json" });
    }
    if (url.pathname === "/api/history")
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ...historyMeta(url.searchParams.get("symbol")),
          observations: syntheticSessionDates.map((date, i) => ({
            date,
            close: 100 + i,
          })),
        }),
      });
    return route.continue();
  });
  const page = await context.newPage();
  await page.goto(baseURL);
  return { context, page, external, queries };
}

try {
  {
    const { context, page, queries } = await openApp();
    const ticker = page.getByRole("combobox", { name: "Symbol" });
    await ticker.pressSequentially("naspres");
    const option = page.getByRole("option", {
      name: "NPN.JO — NASPERS-N · Johannesburg Stock Exchange · Equity",
    });
    await option.waitFor();
    assert.deepEqual(queries, ["naspres"], "typing is debounced into one request");
    await assertAAA(page, "search open");
    await option.click();
    assert.equal(await ticker.inputValue(), "NPN.JO");
    await page.getByLabel(/^Value/).fill("100");
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
    await context.close();
  }
  {
    const { context, page } = await openApp({
      search: { status: 503, body: "{}" },
    });
    const ticker = page.getByRole("combobox", { name: "Symbol" });
    await ticker.fill("stx40.jo");
    await page.getByText("Search unavailable. Type a symbol, like AAPL.").waitFor();
    await page.getByLabel(/^Value/).fill("50");
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByRole("cell", { name: "STX40.JO", exact: true }).waitFor();
    await context.close();
  }
  {
    const { context, page } = await openApp({
      search: { status: 200, body: JSON.stringify({ results: [] }) },
    });
    const ticker = page.getByRole("combobox", { name: "Symbol" });
    await ticker.fill("AAPL");
    await page.getByLabel(/^Value/).fill("50");
    await page.getByRole("combobox", { name: "Symbol" }).press("ArrowDown");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Add holding" }).click({ timeout: 5000 });
    await page.getByRole("cell", { name: "AAPL", exact: true }).waitFor();
    await context.close();
  }
  {
    const { context, page, external } = await openApp({ width: 320 });
    await page.getByRole("combobox", { name: "Symbol" }).fill("bit");
    await page.getByRole("option", { name: /BTC-USD — Bitcoin USD/ }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const box = await page.getByRole("combobox", { name: "Symbol" }).boundingBox();
    assert.ok(box.height >= 44, `ticker target is ${box.height}px`);
    const row = await page.getByRole("option").first().boundingBox();
    assert.ok(row.height >= 44, `option target is ${row.height}px`);
    await assertAAA(page, "search 320px");
    assert.deepEqual(external, []);
    await context.close();
  }
  console.log("ticker search e2e passed");
} finally {
  await browser.close();
}
