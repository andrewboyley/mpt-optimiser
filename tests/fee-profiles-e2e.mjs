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
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });

  const historyRequests = [];
  const externalRequests = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      externalRequests.push(url.href);
      return route.abort();
    }
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    historyRequests.push(symbol);
    const phase = symbol === "STX40" ? 0 : 1.7;
    const observations = syntheticSessionDates.map((date, index) => ({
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

  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
  const legacy = {
    holdings: [
      { ticker: "STX40", value: 700 },
      { ticker: "ETF5IT", value: 300 },
    ],
    cashToInvest: 50,
    buyFee: 0.4,
    buyMinimum: 5,
    sellFee: 0.3,
    sellMinimum: 4,
  };
  await page.addInitScript((record) => {
    if (!localStorage.getItem("portfolio")) localStorage.setItem("portfolio", record);
  }, JSON.stringify(legacy));

  // Legacy record: Standard is selected and its saved values are intact.
  await page.goto(baseURL);
  const profile = page.getByLabel("Fee profile");
  assert.equal(await profile.inputValue(), "standard");
  assert.equal(await page.getByLabel("Buy fee (%)").inputValue(), "0.4");
  assert.equal(await page.getByLabel("Sell minimum fee (ZAR)").inputValue(), "4");

  // Keyboard-only switch at 390 px.
  await profile.focus();
  await page.keyboard.press("ArrowDown");
  assert.equal(await profile.inputValue(), "easyequities");
  assert.equal((await saved()).feeProfile, "easyequities");
  assert.match(await page.locator("main").innerText(), /Estimate only, not a broker quote/);
  assert.match(await page.locator("main").innerText(), /Tariff 2026-02-12-zar-tfsa-etf/);

  // Unsupported until the wallet and each ETF are confirmed: blocked, with an explicit switch.
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.match(await alert.innerText(), /cannot be priced/);
  assert.deepEqual(historyRequests, [], "pricing must be blocked before any market-data request");
  assert.equal(await page.getByText("Total estimated fees").count(), 0);
  assert.equal((await saved()).feeProfile, "easyequities", "no silent fallback to Standard");

  // Reload keeps the selected profile and the untouched Standard values.
  await page.reload();
  assert.equal(await page.getByLabel("Fee profile").inputValue(), "easyequities");
  const afterReload = await saved();
  assert.deepEqual(
    [afterReload.buyFee, afterReload.buyMinimum, afterReload.sellFee, afterReload.sellMinimum],
    [0.4, 5, 0.3, 4],
  );

  // Explicit switch back restores Standard values.
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Switch to Standard fees" }).focus();
  await page.keyboard.press("Enter");
  await page.reload();
  assert.equal(await page.getByLabel("Fee profile").inputValue(), "standard");
  assert.equal(await page.getByLabel("Buy fee (%)").inputValue(), "0.4");

  // Confirm eligibility with the keyboard, then analyse.
  await page.getByLabel("Fee profile").selectOption("easyequities");
  await page.getByLabel("EasyEquities wallet").selectOption("TFSA");
  for (const ticker of ["STX40", "ETF5IT"]) {
    const box = page.getByLabel(`${ticker} is a qualifying ETF`);
    await box.focus();
    await page.keyboard.press("Space");
    assert.equal(await box.isChecked(), true);
  }
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page.getByText("Total estimated fees").waitFor();
  const text = await page.locator("main").innerText();
  assert.match(text, /Residual cash/);
  assert.match(text, /EasyEquities estimate, tariff 2026-02-12-zar-tfsa-etf/);
  assert.match(text, /excluding cash/);
  assert.match(text, /include residual cash/);
  assert.match(text, /Gap/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  assert.ok(overflow <= 0, `page overflows 390px viewport by ${overflow}px`);
  const easyTargets = await page
    .getByRole("heading", { name: "HRP target weights" })
    .evaluate((heading) => heading.nextElementSibling.innerText);

  // Standard on the same data gives the same target weights.
  await page.getByLabel("Fee profile").selectOption("standard");
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page.getByText("Total estimated fees").waitFor();
  const standardTargets = await page
    .getByRole("heading", { name: "HRP target weights" })
    .evaluate((heading) => heading.nextElementSibling.innerText);
  assert.equal(standardTargets, easyTargets);

  assert.deepEqual(externalRequests, [], "no broker or provider requests outside the app origin");
  assert.deepEqual([...new Set(historyRequests)].sort(), ["ETF5IT", "STX40"]);
  await context.close();
  console.log(
    "PASS fee profiles: legacy load, keyboard switch at 390px, reload, blocked unsupported state, explicit Standard switch, estimate, unchanged targets; no external requests",
  );
} finally {
  await browser.close();
}
