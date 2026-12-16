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
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });

  const historyRequests = [];
  const externalRequests = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) {
      if (url.pathname === "/api/history") {
        historyRequests.push(url.searchParams.get("symbol"));
        const observations = syntheticSessionDates.map((date, index) => ({
          date,
          close: 100 + index / 10,
        }));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            provider: "yahoo",
            symbol: `${url.searchParams.get("symbol")}.JO`,
            currency: "ZAR",
            sourceCurrency: "ZAc",
            timezone: "Africa/Johannesburg",
            adjustment: "adjusted-close",
            retrievedAt: "2026-12-04T10:00:00.000Z",
            observations,
          }),
        });
      } else {
        await route.continue();
      }
      return;
    }
    externalRequests.push(url.href);
    await route.abort();
  });

  await page.goto(baseURL);
  await page.getByLabel("Ticker").fill("NPN");
  await page.getByLabel("Value (ZAR)").fill("100");
  await page.getByRole("button", { name: "Add holding" }).click();
  await page.getByRole("button", { name: "Fees", exact: true }).click();
  for (const label of [
    "Buy fee (%)",
    "Buy minimum fee (ZAR)",
    "Sell fee (%)",
    "Sell minimum fee (ZAR)",
  ])
    await page.getByLabel(label).fill("0");

  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByText(/explicitly allow stale data/i).waitFor();
  assert.deepEqual(historyRequests, ["NPN"]);
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  const prices = page.getByRole("status").getByText("Stale: prices to 2026-12-02");
  await prices.waitFor();
  assert.match(
    await prices.locator("xpath=ancestor::span[@title][1]").getAttribute("title"),
    /2023-12-02 to 2026-12-02 \(3-year window\)/,
  );

  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByText(/explicitly allow stale data/i).waitFor();
  assert.deepEqual(
    historyRequests,
    ["NPN"],
    "repeat analysis must use IndexedDB without a request",
  );
  assert.deepEqual(
    externalRequests,
    [],
    "the offline e2e must not contact Yahoo or any external host",
  );

  await context.close();
  console.log(
    "PASS Playwright analysis, stale-data opt-in, IndexedDB reuse; no external network requests",
  );
} finally {
  await browser.close();
}
