import { openFees } from "./fixtures/cards.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { historyMeta } from "./fixtures/history-meta.mjs";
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
  homeCurrency: "ZAR",
  wallets: [
    {
      id: "wallet-ZAR",
      name: "ZAR",
      currency: "ZAR",
      amount: 250,
      fees: { buyFee: 0.4, buyMinimum: 5, sellFee: 0.3, sellMinimum: 4 },
      holdings: [
        { ticker: "STX40.JO", value: 700, currency: "ZAR" },
        { ticker: "ETF5IT.JO", value: 300, currency: "ZAR" },
      ],
    },
  ],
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
        ...historyMeta(url.searchParams.get("symbol")),
        observations: syntheticSessionDates.map((date, index) => ({
          date,
          close: 100 + index / 10,
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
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
    await assertBlocked(page, historyRequests, "walletAmount-wallet-ZAR", "Cash to invest must be");
    assert.equal((await stored(page)).wallets[0].amount, 250, "saved cash is unchanged");
    assert.equal(await cash.inputValue(), "-1", "the visible value is not replaced");
    if (shots)
      await page.screenshot({ path: `${shots}/${width}-invalid-cash.png`, fullPage: true });

    // An invalid fee is also first-in-order after cash is corrected.
    await cash.fill("250");
    await openFees(page);
    await page.getByLabel("Sell fee (%)").fill("-2");
    await page.getByLabel("Buy fee (%)").fill("-3");
    await assertBlocked(page, historyRequests, "buyFee-wallet-ZAR", "Buy fee rate must be");
    assert.deepEqual(await stored(page), saved, "saved values are unchanged");
    if (shots) await page.screenshot({ path: `${shots}/${width}-invalid-fee.png`, fullPage: true });
    await context.close();

    // A rate above 100% is refused at the field and never reaches storage, so reload still loads.
    const over = await openApp({ width, height });
    await openFees(over.page);
    await over.page.getByLabel("Buy fee (%)").fill("150");
    const error = over.page.locator("#error-buyFee-wallet-ZAR");
    await error.getByText("Buy fee rate must be at most 100%").waitFor();
    await error.getByText("The previous saved value is unchanged.").waitFor();
    assert.equal(
      await over.page.locator("#buyFee-wallet-ZAR").getAttribute("aria-invalid"),
      "true",
    );
    assert.deepEqual(await stored(over.page), saved, "saved values are unchanged");
    if (shots)
      await over.page.screenshot({ path: `${shots}/${width}-fee-over.png`, fullPage: true });
    await over.page.reload();
    assert.equal(await over.page.getByText("Saved portfolio could not be read").count(), 0);
    assert.equal(await over.page.getByLabel("Cash to invest (ZAR)").inputValue(), "250");
    await over.page.getByLabel("Cash to invest (ZAR)").fill("1000000000001");
    await over.page.getByText("Cash to invest must be at most").waitFor();
    assert.deepEqual(await stored(over.page), saved, "saved values are unchanged");
    await over.context.close();
  }

  console.log(
    "PASS input validation at 320/390/1440: invalid cash and fees block analysis, focus the first invalid field, keep saved values",
  );
} finally {
  await browser.close();
}
