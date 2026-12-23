import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { savedRecord } from "./fixtures/portfolio-record.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";
import { assertTableFits, wideHoldings } from "./fixtures/trade-fit.mjs";

// Edit, remove with undo, trades table, copy and CSV, focus and keyboard. Needs the Vite server.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

const phases = { AAA: 0, BBB: 1.7, CCC: 3.1 };
const holdings = [
  { ticker: "AAA", value: 1000, currency: "ZAR" },
  { ticker: "BBB", value: 10, currency: "ZAR" },
  { ticker: "CCC", value: 10, currency: "ZAR" },
];

async function openApp(viewport, seed = holdings) {
  const context = await browser.newContext({ viewport });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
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
  // Controllable clock: the undo timeout only moves when the test says so.
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.addInitScript(
    (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
    JSON.stringify(savedRecord(seed)),
  );
  await page.goto(baseURL);
  return { context, page };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const row = (page, ticker) => page.getByRole("row", { name: new RegExp(`^${ticker} `) });

async function analyse(page) {
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Use old prices anyway" }).click();
  await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).waitFor();
}

try {
  // Edit: Enter saves, the analysis is marked out of date, others are unchanged; Escape cancels; invalid is refused.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 });
    await analyse(page);
    await page.getByRole("button", { name: "Edit BBB value" }).click();
    const input = page.getByLabel("Value of BBB");
    assert.equal(await page.evaluate(() => document.activeElement.id), "edit-wallet-ZAR-BBB");
    await input.fill("-1");
    await page.keyboard.press("Enter");
    await page.getByText("Enter the value like 1234.50.").waitFor();
    assert.equal(
      (await saved(page)).wallets[0].holdings[1].value,
      10,
      "invalid edit keeps the saved value",
    );
    await page.keyboard.press("Escape");
    assert.equal(await input.count(), 0, "Escape cancels the edit");
    await page.getByRole("button", { name: "Edit BBB value" }).click();
    await page.getByLabel("Value of BBB").fill("2500.5");
    await page.keyboard.press("Enter");
    await row(page, "BBB")
      .getByText(/ZAR\s2,500\.50/)
      .waitFor();
    assert.deepEqual((await saved(page)).wallets[0].holdings, [
      holdings[0],
      { ticker: "BBB", value: 2500.5, currency: "ZAR" },
      holdings[2],
    ]);
    await page.getByText("Your inputs changed. Analyse again to update.").waitFor();
    assert.equal(
      await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).count(),
      1,
      "a value change keeps the previous analysis, marked out of date",
    );
    await context.close();
  }

  // Remove: no browser dialog, undo restores the position, the notice waits 15 s once focus leaves it.
  {
    const { context, page } = await openApp({ width: 390, height: 844 });
    let dialogs = 0;
    page.on("dialog", (dialog) => {
      dialogs++;
      dialog.dismiss();
    });
    await page.getByRole("button", { name: "Remove BBB" }).click();
    await page.getByText("Removed BBB from ZAR.").waitFor();
    assert.deepEqual(
      (await saved(page)).wallets[0].holdings.map((h) => h.ticker),
      ["AAA", "CCC"],
    );
    await page.getByRole("button", { name: "Undo" }).click();
    assert.deepEqual(
      (await saved(page)).wallets[0].holdings.map((h) => h.ticker),
      ["AAA", "BBB", "CCC"],
    );
    await page.getByRole("button", { name: "Remove CCC" }).click();
    await page.getByText("Removed CCC from ZAR.").waitFor();
    await page.clock.fastForward(60_000);
    assert.equal(
      await page.getByText("Removed CCC from ZAR.").count(),
      1,
      "kept while focus is on Undo",
    );
    await page.getByLabel("Cash to invest (ZAR)").focus();
    await page.clock.fastForward(14_000);
    assert.equal(
      await page.getByText("Removed CCC from ZAR.").count(),
      1,
      "still offered before 15 s",
    );
    await page.clock.fastForward(2000);
    await page.getByText("Removed CCC from ZAR.").waitFor({ state: "detached" });
    assert.equal(await row(page, "CCC").count(), 0, "removal stays after the notice expires");
    assert.equal(dialogs, 0, "no browser dialog");
    // Clear all needs the explicit confirmation; wallets and fees stay.
    await page.getByRole("button", { name: "Clear all holdings" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    assert.equal((await saved(page)).wallets[0].holdings.length, 2);
    await page.getByRole("button", { name: "Clear all holdings" }).click();
    await page.getByRole("button", { name: "Clear all", exact: true }).click();
    const after = await saved(page);
    assert.deepEqual([after.wallets[0].holdings.length, after.wallets[0].fees.buyFee], [0, 0.5]);
    assert.equal(dialogs, 0);
    await context.close();
  }

  // Trades at 320 px: real table, no sideways scroll, copy and CSV, focus after analysis.
  {
    const { context, page } = await openApp({ width: 320, height: 700 });
    await analyse(page);
    assert.equal(await page.evaluate(() => document.activeElement.id), "proposed-trades");
    const table = page.getByRole("region", { name: "Proposed trades (ZAR)" }).getByRole("table");
    await assertTableFits(page, "320 three rows");
    const tradeRows = await table.locator("tbody tr").allInnerTexts();
    assert.ok(tradeRows.length >= 2 && /^1\s+Sell\s+AAA/.test(tradeRows[0]), tradeRows.join("|"));

    await page.getByRole("button", { name: "Copy trades" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const lines = copied.split("\n");
    assert.equal(lines.length, tradeRows.length, "one line per trade");
    assert.match(lines[0], /^Sell AAA \d+\.\d\d ZAR$/);
    assert.match(copied, /\nBuy (BBB|CCC) \d+\.\d\d ZAR/);

    const csv = decodeURIComponent(
      (await page.getByRole("link", { name: "Download CSV" }).getAttribute("href")).split(",")[1],
    );
    assert.match(
      csv,
      /^step,wallet,side,ticker,currency,amount,estimated_fee\n1,ZAR,sell,AAA,ZAR,/,
    );
    assert.equal(
      await page.getByRole("link", { name: "Download CSV" }).getAttribute("download"),
      "trades.csv",
    );
    await context.close();
    for (const width of [320, 360]) {
      const wide = await openApp({ width, height: 700 }, wideHoldings);
      await analyse(wide.page);
      await assertTableFits(wide.page, `${width} eight tickers`);
      await wide.context.close();
    }
  }

  // Keyboard: edit and remove controls are reachable and named; Enter saves.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 });
    const edit = page.getByRole("button", { name: "Edit AAA value" });
    await edit.focus();
    await page.keyboard.press("Enter");
    await page.getByLabel("Value of AAA").fill("1200");
    await page.keyboard.press("Enter");
    assert.equal((await saved(page)).wallets[0].holdings[0].value, 1200);
    await page.getByRole("button", { name: "Remove AAA" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Undo" }).focus();
    await page.keyboard.press("Enter");
    assert.equal((await saved(page)).wallets[0].holdings[0].ticker, "AAA");
    await context.close();
  }
  console.log(
    "PASS streamline UX: edit, remove and undo, clear all, 320 px trades, copy, CSV, focus, keyboard",
  );
} finally {
  await browser.close();
}
