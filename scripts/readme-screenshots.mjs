// Regenerates docs/images/*.png for the README from synthetic data. Needs a running Vite server.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { realisticSeries } from "../tests/fixtures/realistic-prices.mjs";
import { syntheticSessionDates } from "../tests/fixtures/synthetic-session-dates.mjs";
import { savedRecord } from "../tests/fixtures/portfolio-record.mjs";
import { historyMeta } from "../tests/fixtures/history-meta.mjs";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5173";
const out = process.env.README_IMAGES_DIR ?? "docs/images";
await mkdir(out, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const prices = realisticSeries(syntheticSessionDates);
const holdings = ["AAA", "BBB", "CCC", "DDD", "EEE", "FFF"].map((ticker, i) => ({
  ticker,
  value: [90000, 15000, 30000, 20000, 25000, 10000][i],
}));

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 1,
});
// Illustrative search results, shaped like /api/search answers.
const searchResults = [
  { symbol: "AAPL", name: "Apple Inc.", exchange: "NasdaqGS", type: "Equity" },
  { symbol: "APC.DE", name: "Apple Inc.", exchange: "XETRA", type: "Equity" },
  { symbol: "AAPL.MX", name: "Apple Inc.", exchange: "Mexico", type: "Equity" },
];
await context.route("**/api/search*", (route) =>
  route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ results: searchResults }),
  }),
);
await context.route("**/api/history*", (route) => {
  const symbol = new URL(route.request().url()).searchParams.get("symbol");
  return route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ...historyMeta(symbol),
      observations: syntheticSessionDates.map((date, i) => ({ date, close: prices[symbol][i] })),
    }),
  });
});
const page = await context.newPage();
await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
await page.addInitScript(
  (record) => localStorage.setItem("portfolio", record),
  JSON.stringify(
    savedRecord(holdings, {
      amount: 5000,
      fees: { buyFee: 0.5, buyMinimum: 10, sellFee: 0.5, sellMinimum: 10 },
    }),
  ),
);
try {
  await page.goto(baseURL);
  // The fixed header would cover the top of element screenshots.
  await page.addStyleTag({ content: "header { position: static !important; }" });
  await page.getByRole("combobox", { name: "Symbol" }).pressSequentially("apple");
  await page.getByRole("option", { name: /APC\.DE/ }).waitFor();
  // Crop to the add-holding row and the full result list; the page footer would show behind it.
  const hideFooter = await page.addStyleTag({
    content: "footer { visibility: hidden !important; }",
  });
  const field = await page.getByText("Symbol", { exact: true }).last().boundingBox();
  const list = await page.getByRole("listbox").boundingBox();
  const card = await page.locator("section.card").first().boundingBox();
  await page.screenshot({
    path: `${out}/search.png`,
    clip: {
      x: card.x,
      y: field.y - 16,
      width: card.width,
      height: list.y + list.height - field.y + 32,
    },
  });
  await hideFooter.evaluate((tag) => tag.remove());
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Symbol" }).fill("");
  await page.getByRole("button", { name: "Analyse portfolio" }).first().click();
  await page.getByRole("button", { name: "Use old prices anyway" }).click();
  const trades = page.locator("section[aria-labelledby=proposed-trades]");
  await trades.waitFor();
  await trades.screenshot({ path: `${out}/trades.png` });

  await page.getByRole("button", { name: "Charts", exact: true }).click();
  const charts = page.locator("main .charts");
  for (const [label, file] of [
    ["Prices", "chart-prices"],
    ["Correlation", "chart-correlation"],
  ]) {
    await page.getByLabel("Chart", { exact: true }).selectOption({ label });
    await page.waitForTimeout(200);
    await charts.screenshot({ path: `${out}/${file}.png` });
  }

  await page.getByRole("button", { name: "Target weights", exact: true }).click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(0, 0);
  await page
    .locator(".bx--accordion__item", {
      has: page.getByRole("button", { name: "Target weights", exact: true }),
    })
    .screenshot({ path: `${out}/chart-weights.png` });

  await page.goto(`${baseURL}/#/help`);
  await page.waitForTimeout(300);
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({ path: `${out}/help.png` });
} finally {
  await browser.close();
}
