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

const saved = {
  holdings: [
    { ticker: "STX40", value: 700 },
    { ticker: "ETF5IT", value: 300 },
  ],
  cashToInvest: 250,
  buyFee: 0.4,
  buyMinimum: 5,
  sellFee: 0.3,
  sellMinimum: 4,
};

async function openApp(viewport, record = saved) {
  const context = await browser.newContext({ viewport });
  const historyRequests = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL || url.pathname !== "/api/history") return route.continue();
    historyRequests.push(url.searchParams.get("symbol"));
    return route.fulfill({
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
        observations: syntheticSessionDates.map((date, index) => ({
          date,
          close: 100 + index / 10,
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
  await page.addInitScript(
    (value) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", value),
    JSON.stringify(record),
  );
  await page.goto(baseURL);
  return { context, page, historyRequests };
}
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const activeId = (page) => page.evaluate(() => document.activeElement.id);

async function assertBlocked(page, historyRequests, field, message) {
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByText(message).first().waitFor();
  assert.equal(await activeId(page), field, "focus moves to the first invalid input");
  assert.equal(await page.locator(`#${field}`).getAttribute("aria-invalid"), "true");
  assert.deepEqual(historyRequests, [], "analysis must not start");
  assert.equal(await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).count(), 0);
  assert.equal(await page.getByText("Fetching market history").count(), 0);
}

try {
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    // Visible cash is invalid: never analyse with the saved R250.
    const { context, page, historyRequests } = await openApp({ width, height });
    const cash = page.getByLabel("Cash to invest (ZAR)");
    await cash.fill("-1");
    await assertBlocked(page, historyRequests, "cash-to-invest", "Cash to invest must be");
    assert.equal((await stored(page)).cashToInvest, 250, "saved cash is unchanged");
    assert.equal(await cash.inputValue(), "-1", "the visible value is not replaced");
    if (shots)
      await page.screenshot({ path: `${shots}/${width}-invalid-cash.png`, fullPage: true });

    // An invalid fee is also first-in-order after cash is corrected.
    await cash.fill("250");
    await page.getByLabel("Sell fee (%)").fill("-2");
    await page.getByLabel("Buy fee (%)").fill("-3");
    await assertBlocked(page, historyRequests, "buy-fee-rate", "Buy fee rate must be");
    assert.deepEqual(await stored(page), saved, "saved values are unchanged");
    if (shots) await page.screenshot({ path: `${shots}/${width}-invalid-fee.png`, fullPage: true });
    await context.close();
  }

  // A fee error on a hidden Standard field does not block the EasyEquities profile.
  {
    const { context, page, historyRequests } = await openApp(
      { width: 1440, height: 900 },
      { ...saved, feeProfile: "standard" },
    );
    await page.getByLabel("Buy fee (%)").fill("-3");
    await page.getByLabel("Fee profile").selectOption("easyequities");
    await page.getByRole("button", { name: "Analyse portfolio" }).click();
    await page.getByRole("alert").filter({ hasText: "cannot be priced" }).waitFor();
    assert.deepEqual(historyRequests, [], "blocked by the visible profile, not the hidden field");
    await context.close();
  }
  console.log(
    "PASS input validation at 320/390/1440: invalid cash and fees block analysis, focus the first invalid field, keep saved values",
  );
} finally {
  await browser.close();
}
