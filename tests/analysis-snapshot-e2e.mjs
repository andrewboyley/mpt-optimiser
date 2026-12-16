import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const playwrightExecutable = chromium.executablePath();
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(playwrightExecutable) ? {} : { executablePath: systemChromium || undefined }),
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });

  let release;
  const gate = new Promise((resolve) => (release = resolve));
  let held = 0;
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL || url.pathname !== "/api/history") return route.continue();
    held++;
    await gate;
    const symbol = url.searchParams.get("symbol");
    const phase = symbol === "STX40" ? 0 : 1.7;
    // Drop the newest session so the run fails with a stale-history offer.
    const observations = syntheticSessionDates.slice(0, -1).map((date, index) => ({
      date,
      close: 100 + index / 10 + 3 * Math.sin(index / 7 + phase),
    }));
    await route.fulfill({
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
        observations,
      }),
    });
  });

  await page.addInitScript(() => {
    if (!localStorage.getItem("portfolio"))
      localStorage.setItem(
        "portfolio",
        JSON.stringify({
          holdings: [
            { ticker: "STX40", value: 700 },
            { ticker: "ETF5IT", value: 300 },
          ],
          cashToInvest: 50,
          buyFee: 0.4,
          buyMinimum: 5,
          sellFee: 0.3,
          sellMinimum: 4,
        }),
      );
  });
  await page.goto(baseURL);

  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByText("Fetching market history").waitFor();
  while (held < 2) await page.waitForTimeout(25);

  // An import that completes while history is outstanding replaces the portfolio.
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator("#holdings-csv").setInputFiles({
    name: "holdings.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("ticker,value\nSTX40,900\n"),
  });
  await page.getByRole("row", { name: /STX40 900.00/ }).waitFor();
  release();
  await page.getByText("Fetching market history").waitFor({ state: "detached" });

  assert.equal(
    await page.getByRole("alert").count(),
    0,
    "superseded run must not publish an error",
  );
  assert.equal(
    await page.getByRole("button", { name: "Allow stale history for this analysis" }).count(),
    0,
    "superseded run must not offer a stale retry",
  );
  assert.equal(await page.getByRole("heading", { name: /^Proposed trades/ }).count(), 0);
  assert.equal(await page.getByRole("group", { name: "Trade totals" }).count(), 0);
  await context.close();
  console.log(
    "PASS analysis snapshot: import during analysis leaves no result, error or stale offer",
  );
} finally {
  await browser.close();
}
