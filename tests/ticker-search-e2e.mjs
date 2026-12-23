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
    name: "Naspers Ltd -N-",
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
      name: /NPN\.JO.*Naspers Ltd -N-.*Johannesburg Stock Exchange.*Equity/,
    });
    await option.waitFor();
    assert.deepEqual(queries, ["naspres"], "typing is debounced into one request");
    await assertAAA(page, "search open");
    await option.click();
    assert.equal(await ticker.inputValue(), "NPN.JO");
    await page.getByLabel(/^Amount held/).fill("100");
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
    await page
      .getByText("Search unavailable. Type the full symbol, like AAPL, and add it.")
      .waitFor();
    await page.getByLabel(/^Amount held/).fill("50");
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
    await page.getByLabel(/^Amount held/).fill("50");
    await page.getByRole("combobox", { name: "Symbol" }).press("ArrowDown");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Add holding" }).click({ timeout: 5000 });
    await page.getByRole("cell", { name: "AAPL", exact: true }).waitFor();
    await context.close();
  }
  {
    const { context, page, external } = await openApp({ width: 320 });
    await page.getByRole("combobox", { name: "Symbol" }).fill("bit");
    await page
      .getByRole("option", {
        name: /BTC-USD.*Bitcoin USD.*CCC.*Cryptocurrency/,
      })
      .waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const box = await page.getByRole("combobox", { name: "Symbol" }).boundingBox();
    assert.ok(box.height >= 44, `ticker target is ${box.height}px`);
    const row = await page.getByRole("option").first().boundingBox();
    assert.ok(row.height >= 44, `option target is ${row.height}px`);
    await assertAAA(page, "search 320px");
    assert.deepEqual(external, []);
    await context.close();
  }
  for (const width of [320, 1440]) {
    const { context, page } = await openApp({ width });
    await page.getByRole("combobox", { name: "Symbol" }).fill("n");
    const options = page.getByRole("option");
    await options.first().waitFor();
    await page.keyboard.press("ArrowDown");
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `overflow at ${width}`,
    );
    for (const i of [0, 1]) {
      const option = options.nth(i);
      const name =
        (await option.getAttribute("aria-label")) ??
        (await option.innerText()).replace(/\s+/g, " ");
      assert.match(
        name,
        i ? /BTC-USD.*Bitcoin USD.*CCC/ : /NPN\.JO.*Naspers Ltd -N-.*Johannesburg/,
      );
      const row = await option.boundingBox();
      assert.ok(row.height >= 44, `option ${row.height}px at ${width}`);
      const sym = await option.locator(".symbol-text").boundingBox();
      const detail = await option.locator(".detail").boundingBox();
      assert.ok(detail.y >= sym.y + sym.height, `name sits below symbol at ${width}`);
      assert.ok(detail.x + detail.width <= row.x + row.width + 1, `name inside row at ${width}`);
    }
    const menu = await page.locator(".symbol .bx--list-box__menu").boundingBox();
    assert.ok(menu.x >= 0 && menu.x + menu.width <= width, `menu inside viewport at ${width}`);
    if (width >= 1024) assert.ok(menu.width >= 400, `menu is ${menu.width}px wide at ${width}`);
    for (const i of [0, 1]) {
      const sym = await options
        .nth(i)
        .locator(".symbol-text")
        .evaluate((el) => ({
          h: el.getBoundingClientRect().height,
          lh: parseFloat(getComputedStyle(el).lineHeight),
        }));
      assert.ok(sym.h <= sym.lh * 1.5, `symbol wraps at ${width}`);
    }
    await assertAAA(page, `search two-line ${width}px`);
    await context.close();
  }
  console.log("ticker search e2e passed");
} finally {
  await browser.close();
}
