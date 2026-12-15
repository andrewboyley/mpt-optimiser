import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// Needs the Vite server from docs/browser-testing.md. SHOTS_DIR saves screenshots.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const shots = process.env.SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

const phases = { AAA: 0, BBB: 1.7, CCC: 3.1 };
async function openApp(viewport, holdings, cashToInvest, fees = {}) {
  const context = await browser.newContext({ viewport });
  const external = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        provider: "yahoo",
        symbol: `${symbol}.JO`,
        currency: "ZAR",
        sourceCurrency: "ZAc",
        timezone: "Africa/Johannesburg",
        adjustment: "adjusted-close",
        retrievedAt: "2026-12-04T10:00:00.000Z",
        observations: syntheticSessionDates.map((date, index) => ({
          date,
          close: 100 + index / 10 + 3 * Math.sin(index / 7 + (phases[symbol] ?? 0)),
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
  await page.addInitScript(
    (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
    JSON.stringify({
      holdings,
      cashToInvest,
      buyFee: 0.5,
      buyMinimum: 1,
      sellFee: 0.5,
      sellMinimum: 1,
      ...fees,
    }),
  );
  await page.goto(baseURL);
  return { context, page, external };
}

async function analyse(page) {
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).waitFor();
}

const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const inView = async (locator, width) => {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= width, `visible within ${width}px`);
};

try {
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    // Sale-funded buys: no cash to invest, everything held in one ticker.
    const { context, page, external } = await openApp(
      { width, height },
      [
        { ticker: "AAA", value: 1000 },
        { ticker: "BBB", value: 10 },
        { ticker: "CCC", value: 10 },
      ],
      0,
    );
    await analyse(page);
    const main = page.locator("main");
    const headings = await main.locator("h3").allInnerTexts();
    assert.ok(
      headings.indexOf("Proposed trades (ZAR)") < headings.indexOf("HRP target weights") &&
        headings.indexOf("Proposed trades (ZAR)") <
          headings.indexOf("Allocation: current, target and projected"),
      `trades lead the explanation: ${headings}`,
    );
    const table = page.getByRole("region", { name: "Proposed trades (ZAR)" }).getByRole("table");
    const sell = table
      .getByRole("row")
      .filter({ hasText: "Sell" })
      .filter({ hasText: "AAA" })
      .first();
    await sell.waitFor();
    const rows = table.getByRole("row");
    for (let i = 1; i < (await rows.count()); i++) {
      const row = rows.nth(i);
      if (!(await row.getByRole("cell").count())) continue;
      const text = await row.innerText();
      if (/^\s*(Buy|Sell)?\s*$/.test(text)) continue;
      for (const cell of await row.getByRole("cell").all())
        if (await cell.isVisible()) await inView(cell, width);
    }
    const detail = main.getByText("Estimated fee").first();
    await detail.waitFor();
    await inView(detail, width);
    await inView(main.getByText("Cash impact").first(), width);
    await main.getByText("Relies on planned sales").first().waitFor();
    assert.match(await main.innerText(), /may not be available until the sales settle/);
    assert.match(await main.innerText(), /Total estimated fees/);
    assert.match(await main.innerText(), /Residual cash/);
    assert.match(await main.innerText(), /excluding cash/);
    assert.match(await main.innerText(), /include residual cash/);
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    if (shots) await page.screenshot({ path: `${shots}/${width}-sale-funded.png`, fullPage: true });
    assert.deepEqual(external, []);
    await context.close();
  }

  // Keyboard: analyse using only the keyboard and reach the trade review.
  {
    const { context, page } = await openApp(
      { width: 390, height: 844 },
      [
        { ticker: "AAA", value: 1000 },
        { ticker: "BBB", value: 10 },
      ],
      0,
    );
    await page.getByRole("button", { name: "Analyse portfolio" }).focus();
    await page.keyboard.press("Enter");
    const stale = page.getByRole("button", { name: "Allow stale history for this analysis" });
    await stale.waitFor();
    await stale.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).waitFor();
    const region = page.getByRole("region", { name: "Proposed trades (ZAR)" });
    assert.equal(await region.count(), 1, "trade review is a labelled landmark");
    await context.close();
  }

  // No trades needed: one holding already is the whole target.
  {
    const { context, page } = await openApp(
      { width: 390, height: 844 },
      [{ ticker: "AAA", value: 500 }],
      0,
    );
    await analyse(page);
    const main = page.locator("main");
    await main.getByText("No trades needed.").waitFor();
    assert.match(await main.innerText(), /No holding is above its\s+target/);
    assert.equal(
      await page.getByRole("region", { name: "Proposed trades (ZAR)" }).getByRole("table").count(),
      0,
    );
    assert.doesNotMatch(await main.innerText(), /Trade plan unavailable/);
    assert.match(await main.innerText(), /Total estimated fees/);
    if (shots) await page.screenshot({ path: `${shots}/390-no-trades.png`, fullPage: true });
    await context.close();
  }
  // Weights without trades: the sell fee exceeds the sale, so no plan can be made.
  for (const width of [320, 390]) {
    const { context, page } = await openApp(
      { width, height: 800 },
      [
        { ticker: "AAA", value: 1000 },
        { ticker: "BBB", value: 10 },
      ],
      0,
      { sellMinimum: 5000 },
    );
    await analyse(page);
    const main = page.locator("main");
    await main.getByText("Trade plan unavailable:").waitFor();
    assert.match(
      await main.innerText(),
      /Estimated sell fee exceeds the AAA trade value\. Next step/,
    );
    assert.match(await main.innerText(), /Next step: Review the fee assumptions/);
    assert.match(await main.innerText(), /not a trade recommendation/);
    assert.equal(await main.getByText("No trades needed.").count(), 0);
    assert.equal(await main.getByText("Total estimated fees").count(), 0);
    await main.getByRole("heading", { name: "HRP target weights" }).waitFor();
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    if (shots)
      await page.screenshot({ path: `${shots}/${width}-plan-unavailable.png`, fullPage: true });
    await context.close();
  }
  console.log(
    "PASS trade-first review at 320/390/1440: order before allocation, side/ticker/gross in view, sale-funded buy and settlement note, keyboard, no-trade state, plan-unavailable state, no overflow",
  );
} finally {
  await browser.close();
}
