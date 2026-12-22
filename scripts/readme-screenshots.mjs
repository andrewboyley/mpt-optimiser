// Regenerates docs/images/*.png for the README from synthetic data. Needs a running Vite server.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { realisticSeries } from "../tests/fixtures/realistic-prices.mjs";
import { syntheticSessionDates } from "../tests/fixtures/synthetic-session-dates.mjs";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5173";
const out = "docs/images";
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
  viewport: { width: 1100, height: 900 },
  deviceScaleFactor: 1,
});
await context.route("**/api/history*", (route) => {
  const symbol = new URL(route.request().url()).searchParams.get("symbol");
  return route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      provider: "yahoo",
      symbol: `${symbol}.JO`,
      currency: "ZAR",
      sourceCurrency: "ZAc",
      timezone: "Africa/Johannesburg",
      adjustment: "adjusted-close",
      retrievedAt: "2026-12-08T10:00:00.000Z",
      observations: syntheticSessionDates.map((date, i) => ({ date, close: prices[symbol][i] })),
    }),
  });
});
const page = await context.newPage();
await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
await page.addInitScript(
  (record) => localStorage.setItem("portfolio", record),
  JSON.stringify({
    holdings,
    cashToInvest: 5000,
    buyFee: 0.5,
    buyMinimum: 10,
    sellFee: 0.5,
    sellMinimum: 10,
  }),
);
try {
  await page.goto(baseURL);
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  const trades = page.locator("section[aria-labelledby=proposed-trades]");
  await trades.waitFor();
  // The fixed header would cover the top of element screenshots.
  await page.addStyleTag({ content: "header { position: static !important; }" });
  await trades.screenshot({ path: `${out}/trades.png` });

  await page.getByRole("button", { name: "Charts", exact: true }).click();
  const charts = page.locator("main .charts");
  for (const [label, file] of [
    ["Prices", "chart-prices"],
    ["Correlation", "chart-correlation"],
    ["Weights", "chart-weights"],
  ]) {
    await page.getByLabel("Chart", { exact: true }).selectOption({ label });
    await page.waitForTimeout(200);
    await charts.screenshot({ path: `${out}/${file}.png` });
  }

  await page.goto(`${baseURL}/#/help`);
  await page.waitForTimeout(300);
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({ path: `${out}/help.png` });
} finally {
  await browser.close();
}
