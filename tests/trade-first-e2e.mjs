import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { savedRecord } from "./fixtures/portfolio-record.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";
import { assertTableFits, flagHoldings, wideHoldings } from "./fixtures/trade-fit.mjs";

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
const threeRows = [
  { ticker: "AAA", value: 1000 },
  { ticker: "BBB", value: 10 },
  { ticker: "CCC", value: 10 },
];
const defaultFees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };
async function openApp(viewport, holdings = threeRows, cashToInvest = 0, fees = {}) {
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
        ...historyMeta(symbol),
        observations: syntheticSessionDates.map((date, index) => ({
          date,
          close:
            100 +
            index / 10 +
            3 *
              Math.sin(
                index / 7 +
                  (phases[symbol] ?? [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0)),
              ),
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.addInitScript(
    (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
    JSON.stringify(
      savedRecord(holdings, { amount: cashToInvest, fees: { ...defaultFees, ...fees } }),
    ),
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
    const table = page.getByRole("region", { name: "Proposed trades (ZAR)" }).getByRole("table");
    const sell = table.getByRole("row").filter({ hasText: "Sell" }).filter({ hasText: "AAA" });
    await sell.waitFor();
    // Rows carry their step, from 1, in order; every visible cell sits inside the viewport.
    const body = await table.locator("tbody tr").allInnerTexts();
    assert.deepEqual(
      body.map((text) => text.match(/^\d+/)?.[0]),
      body.map((_, i) => String(i + 1)),
      `steps count up: ${body}`,
    );
    for (const cell of await table.getByRole("cell").all())
      if (await cell.isVisible()) await inView(cell, width);
    const scrolls = await table.evaluate((t) => {
      const box = t.closest(".bx--data-table-content");
      return box.scrollWidth - box.clientWidth;
    });
    assert.ok(scrolls <= 0, `trades table scrolls sideways by ${scrolls}px at ${width}px`);
    // One notice for the whole table, none per row, and no expanders.
    assert.equal(await main.getByText("Sale proceeds:").count(), 1);
    assert.equal(await main.getByText("Relies on planned sales").count(), 0);
    assert.equal(await page.getByRole("button", { name: /Expand|Collapse/ }).count(), 0);
    // Totals are one summary strip above the table, not footer rows; all four stay text.
    assert.equal(await table.locator("tfoot").count(), 0);
    const totals = page
      .getByRole("region", { name: "Proposed trades (ZAR)" })
      .getByRole("group", { name: "Trade totals" });
    const totalsText = await totals.innerText();
    for (const label of ["Sales", "Sell fees", "Purchases", "Buy fees", "Residual cash"])
      assert.match(totalsText, new RegExp(`${label}\\s+ZAR\\s[\\d,]+\\.\\d\\d`));
    await totals.getByRole("img", { name: /^Purchases and buy fees paid from/ }).waitFor();
    // Each row carries its meaning as text and in accessible names, not colour alone.
    const rows = table.locator("tbody tr");
    assert.match(await rows.first().innerText(), /^\d+\s+Sell\s+AAA[\s\S]*\u2212ZAR\s[\d,]+\.\d\d/);
    assert.match(await rows.last().innerText(), /^\d+\s+Buy\s+(BBB|CCC)[\s\S]*\+ZAR\s[\d,]+\.\d\d/);
    const bars = table.getByRole("img", {
      name: /^Weight [\d.]+% now, [\d.]+% after trades, target [\d.]+%, /,
    });
    assert.equal(await bars.count(), await rows.count(), "a weight bar on every row");
    for (const bar of await bars.all())
      assert.ok(await bar.isVisible(), `weight bar visible at ${width}px`);
    for (const tr of await rows.all()) {
      const text = await tr.innerText();
      const delta = text.match(/([+\u2212])(?:<)?[\d.]+ pt/)?.[1];
      if (/^\d+\s+Buy/.test(text)) assert.equal(delta, "+", `a Buy shows a rising weight: ${text}`);
      if (/^\d+\s+Sell/.test(text))
        assert.equal(delta, "\u2212", `a Sell shows a falling weight: ${text}`);
    }
    assert.doesNotMatch(await main.innerText(), /ZAR from sales/);
    await assertTableFits(page, `${width} three rows`);
    assert.equal(await totals.locator(".seg").count(), 0, "no bar for a single funding source");
    assert.match(totalsText, /All from sales after sell fees/);
    assert.match(await bars.first().getAttribute("aria-label"), /decrease [\d.<]+ points$/);
    assert.match(await main.innerText(), /sales may not settle first/);
    const headers = await table.getByRole("columnheader").allInnerTexts();
    assert.deepEqual(headers.slice(0, 4), ["Step and action", "Ticker", "Amount", "Fee"]);
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    if (shots) await page.screenshot({ path: `${shots}/${width}-sale-funded.png`, fullPage: true });
    assert.deepEqual(external, []);
    await context.close();
  }

  // Cash to invest above zero with cash left over: cash, sale proceeds and left-over segments.
  {
    const { context, page } = await openApp(
      { width: 320, height: 700 },
      [
        { ticker: "AAA", value: 1000 },
        { ticker: "BBB", value: 10 },
        { ticker: "CCC", value: 10 },
      ],
      300,
      { buyMinimum: 300 },
    );
    await analyse(page);
    const totals = page.getByRole("group", { name: "Trade totals" });
    const funding = totals.getByRole("img", { name: /^Purchases and buy fees paid from/ });
    const name = await funding.getAttribute("aria-label");
    assert.match(name, /cash to invest ZAR\s300\.00/);
    // The funding figures reconcile with labelled summary figures on screen.
    const figure = async (label) => {
      const text = await totals
        .locator("dt", { hasText: new RegExp(`^${label}$`) })
        .locator("xpath=following-sibling::dd")
        .innerText();
      return Number(text.replace(/[^\d.]/g, ""));
    };
    const named = (label) =>
      Number(name.match(new RegExp(`${label} ZAR\\s([\\d,]+\\.\\d\\d)`))[1].replaceAll(",", ""));
    const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.011, `${what}: ${a} vs ${b}`);
    near(
      named("cash to invest") + named("sales after sell fees"),
      (await figure("Purchases")) + (await figure("Buy fees")),
      "funding adds up to purchases plus buy fees",
    );
    near(named("residual cash"), await figure("Residual cash"), "left over is the residual cash");
    near(
      300 + (await figure("Sales")) - (await figure("Sell fees")),
      (await figure("Purchases")) + (await figure("Buy fees")) + (await figure("Residual cash")),
      "cash plus sales after sell fees pays for purchases, buy fees and what is left",
    );
    assert.match(name, /sales after sell fees ZAR\s[1-9]\d*\.\d\d/);
    assert.match(name, /residual cash ZAR\s[1-9]\d*\.\d\d/);
    assert.equal(await funding.locator(".seg").count(), 3, "one segment per funding source");
    assert.match(await totals.innerText(), /Residual cash\sZAR\s[1-9]\d*\.\d\d/);
    assert.ok((await overflow(page)) <= 0, "no horizontal overflow");
    await context.close();
  }

  // Eight six-figure tickers fit at 320 and 360, and a 32px root font does not overflow the page.
  for (const width of [320, 360]) {
    const { context, page } = await openApp({ width, height: 700 }, wideHoldings, 0);
    await analyse(page);
    await assertTableFits(page, `${width} eight tickers`);
    const rows = page.getByRole("region", { name: "Proposed trades (ZAR)" }).locator("tbody tr");
    for (const tr of await rows.all()) {
      const text = await tr.innerText();
      const delta = text.match(/([+\u2212])(?:<)?[\d.]+ pt/)?.[1];
      if (/^\d+\s+Buy/.test(text)) assert.equal(delta, "+", text);
      if (/^\d+\s+Sell/.test(text)) assert.equal(delta, "\u2212", text);
    }
    if (shots) await page.screenshot({ path: `${shots}/${width}-eight.png`, fullPage: true });
    await context.close();
  }
  // Six small tickers: fee flags stay fully visible inside the table at 320 and 360.
  for (const width of [320, 360]) {
    const { context, page } = await openApp({ width, height: 700 }, flagHoldings, 20, {
      buyMinimum: 5,
      sellMinimum: 5,
    });
    await analyse(page);
    await assertTableFits(page, `${width} six tickers`);
    const flags = page.locator("section[aria-labelledby='proposed-trades'] .flag");
    assert.ok((await flags.count()) > 0, "the fixture draws at least one fee flag");
    for (const flag of await flags.all()) await inView(flag, width);
    if (shots) await page.screenshot({ path: `${shots}/${width}-six-flags.png`, fullPage: true });
    await context.close();
  }
  {
    const { context, page } = await openApp({ width: 320, height: 700 });
    await page.addStyleTag({ content: "html{font-size:32px}" });
    await analyse(page);
    // Heading row, toolbar and notice wrap inside the viewport (the fixed header is not this component's).
    const out = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const parts = document.querySelectorAll(
        "section[aria-labelledby='proposed-trades'] > .head, section[aria-labelledby='proposed-trades'] .head > *, section[aria-labelledby='proposed-trades'] .bx--inline-notification",
      );
      return [...parts]
        .filter((e) => e.getBoundingClientRect().right > width + 0.5)
        .map((e) => e.className);
    });
    assert.deepEqual(
      out,
      [],
      "trades heading, toolbar and notice stay in view at a 32px root font",
    );
    const h3 = await page.locator("#proposed-trades").boundingBox();
    assert.ok(h3.height < 200, `heading wraps by words, not letters: ${h3.height}px tall`);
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
    assert.match(await main.innerText(), /Your portfolio already matches the target/);
    assert.equal(
      await page.getByRole("region", { name: "Proposed trades (ZAR)" }).getByRole("table").count(),
      0,
    );
    assert.doesNotMatch(await main.innerText(), /Trade plan unavailable/);
    if (shots) await page.screenshot({ path: `${shots}/390-no-trades.png`, fullPage: true });
    await context.close();
  }
  // A sell whose fee exceeds its value is left out and named; the plan itself stays available.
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
    await main
      .getByText("Not planned because the estimated fee is not below the sale value: AAA.")
      .waitFor();
    assert.equal(await main.getByText("Trade plan unavailable:").count(), 0);
    await main.getByRole("button", { name: "Target weights" }).waitFor();
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    if (shots)
      await page.screenshot({ path: `${shots}/${width}-skipped-sell.png`, fullPage: true });
    await context.close();
  }
  console.log(
    "PASS trade table at 320/390/1440: numbered steps, no sideways scroll, totals strip, weight bars, signed amounts, one proceeds notice, no expanders, keyboard, no-trade and skipped-sell states, no overflow",
  );
} finally {
  await browser.close();
}
