import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { assertAAA } from "./contrast.mjs";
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

// DDD moves almost exactly like AAA, so that pair is a near duplicate.
const phases = { AAA: 0, BBB: 1.7, CCC: 3.1, DDD: 0.1 };
async function openApp(viewport, holdings) {
  const context = await browser.newContext({ viewport });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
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
      cashToInvest: 0,
      buyFee: 0.5,
      buyMinimum: 1,
      sellFee: 0.5,
      sellMinimum: 1,
    }),
  );
  await page.goto(baseURL);
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page
    .getByRole("button", { name: "Target weights" })
    .waitFor({ timeout: 8000 })
    .catch(async (e) => {
      console.log(await page.locator("main").innerText());
      throw e;
    });
  return { context, page };
}

const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

try {
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    const { context, page } = await openApp({ width, height }, [
      { ticker: "AAA", value: 1000 },
      { ticker: "BBB", value: 100 },
      { ticker: "CCC", value: 100 },
      { ticker: "DDD", value: 300 },
    ]);
    const item = page.getByRole("button", { name: "Risk", exact: true });
    assert.equal(await item.getAttribute("aria-expanded"), "false", "Risk starts collapsed");
    await item.click();
    assert.equal(await item.getAttribute("aria-expanded"), "true");
    const main = page.locator("main");
    const table = main.getByRole("table", { name: /^Target weight and share of historical/ });
    await table.waitFor();
    const rows = table.locator("tbody tr");
    assert.equal(await rows.count(), 4, "a row per ticker");
    const shares = [];
    for (const row of await rows.all()) {
      const cells = await row.locator("td").allInnerTexts();
      assert.match(cells[1], /^\d+\.\d%/);
      assert.match(cells[2], /^\d+\.\d%/);
      shares.push(parseFloat(cells[2]));
    }
    assert.deepEqual(
      shares,
      [...shares].sort((a, b) => b - a),
      "sorted by risk share",
    );
    assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) - 100) < 0.5, "shares sum to 100%");
    const text = await main.innerText();
    assert.match(text, /HRP balances risk between groups, not equally per ticker\./);
    assert.match(
      text,
      /In this window \(\d{4}-\d\d-\d\d to \d{4}-\d\d-\d\d\), annualised volatility would have been\s+\d+\.\d% with current weights and\s+\d+\.\d% with target weights\./,
    );
    assert.doesNotMatch(text, /forecast|expected return/i);
    const pairs = main.getByRole("heading", { name: "Near-duplicate pairs" }).locator("xpath=..");
    assert.match(await pairs.innerText(), /AAA and DDD\s+(0\.99|1\.00)/);
    assert.equal(await pairs.getByRole("listitem").count(), 1, "only the duplicate pair listed");
    for (const box of await main.locator(".risk .track").all()) {
      assert.equal(await box.getAttribute("aria-hidden"), "true", "bars are decorative");
    }
    await assertAAA(page, `Risk ${width}px`);
    if (shots) await page.screenshot({ path: `${shots}/${width}-risk.png`, fullPage: true });
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    const wide = await main
      .locator(".risk")
      .evaluate((node) => node.scrollWidth - node.clientWidth);
    if (wide > 0)
      console.log(
        await main.locator(".risk").evaluate((n) =>
          [...n.querySelectorAll("*")]
            .filter((e) => e.getBoundingClientRect().right > n.getBoundingClientRect().right + 0.5)
            .map(
              (e) =>
                e.tagName +
                "." +
                e.className +
                " " +
                e.getBoundingClientRect().right +
                "/" +
                n.getBoundingClientRect().right,
            )
            .join("\n"),
        ),
      );
    assert.ok(wide <= 0, `risk block scrolls sideways by ${wide}px at ${width}px`);
    if (shots) await page.screenshot({ path: `${shots}/${width}-risk.png`, fullPage: true });
    await context.close();
  }

  // No near duplicates, and a single holding: the item still renders.
  {
    const { context, page } = await openApp({ width: 390, height: 844 }, [
      { ticker: "AAA", value: 500 },
      { ticker: "BBB", value: 500 },
    ]);
    await page.getByRole("button", { name: "Risk", exact: true }).click();
    await page.getByText("No pairs at or above 0.80.").waitFor();
    await context.close();
  }
  {
    const { context, page } = await openApp({ width: 390, height: 844 }, [
      { ticker: "AAA", value: 500 },
    ]);
    await page.getByRole("button", { name: "Risk", exact: true }).click();
    await page.getByText("No pairs at or above 0.80.").waitFor();
    assert.match(await page.locator("main").innerText(), /AAA\s+100\.0%\s+100\.0%/);
    await context.close();
  }
  console.log(
    "PASS risk review at 320/390/1440: collapsed Risk item, sorted risk-share rows, volatility sentence, near-duplicate list and empty state, text alternatives, no overflow",
  );
} finally {
  await browser.close();
}
