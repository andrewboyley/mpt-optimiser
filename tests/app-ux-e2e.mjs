import { openFees } from "./fixtures/cards.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { savedRecord } from "./fixtures/portfolio-record.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// Entry, fees, errors and focus at the edges a first-time user hits. Needs the Vite server. SHOTS_DIR saves screenshots.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const shots = process.env.SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
const holdings = [
  { ticker: "AAA", value: 100, currency: "ZAR" },
  { ticker: "BBB", value: 10, currency: "ZAR" },
  { ticker: "CCC", value: 10, currency: "ZAR" },
];

async function openApp(viewport, { seed, status = {}, delay = 0 } = {}) {
  const context = await browser.newContext({ viewport });
  const calls = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) return route.abort();
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    calls.push(symbol);
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    if (status[symbol])
      return route.fulfill({ status: status[symbol], contentType: "application/json", body: "{}" });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...historyMeta(symbol),
        observations: syntheticSessionDates.map((date, index) => ({
          date,
          close: 100 + index / 10 + 3 * Math.sin(index / 7 + symbol.charCodeAt(0)),
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  if (seed)
    await page.addInitScript(
      (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
      JSON.stringify(seed),
    );
  await page.goto(baseURL);
  return { context, page, calls };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const active = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return `${el?.tagName}#${el?.id}|${el?.getAttribute("aria-label") ?? el?.textContent?.trim().slice(0, 30)}`;
  });
const shot = (page, name) =>
  shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

try {
  for (const width of [320, 390, 1440]) {
    // X-1: a typed decimal comma is cents; ambiguous forms are refused beside the field.
    {
      const { context, page } = await openApp({ width, height: 900 });
      await page.getByLabel("Symbol").fill("stx40.jo");
      await page.getByLabel("Amount held (ZAR)").fill("1234,50");
      await page.getByRole("button", { name: "Add holding" }).click();
      await page.getByRole("cell", { name: "STX40.JO", exact: true }).waitFor();
      assert.deepEqual((await saved(page)).wallets[0].holdings, [
        {
          ticker: "STX40.JO",
          value: 1234.5,
          currency: "ZAR",
          exchange: "Test Exchange",
          type: "EQUITY",
        },
      ]);
      await page.getByLabel("Symbol").fill("NPN.JO");
      await page.getByLabel("Amount held (ZAR)").fill("1,234.50");
      await page.getByRole("button", { name: "Add holding" }).click();
      await page.getByText("Enter the value like 1234.50.").waitFor();
      assert.equal(await page.getByLabel("Amount held (ZAR)").getAttribute("aria-invalid"), "true");
      assert.equal(
        (await saved(page)).wallets[0].holdings.length,
        1,
        "ambiguous amount is not saved",
      );
      assert.match(await active(page), /value-wallet-ZAR/, "focus moves to the bad field");
      await shot(page, `${width}-comma-entry`);
      await page.getByLabel("Cash to invest (ZAR)").fill("20 000,5");
      assert.equal((await saved(page)).wallets[0].amount, 20000.5);
      await context.close();
    }

    // A-1: a fresh app with no fee input shows 0 in Fees and analyses straight away with zero fees.
    {
      const { context, page, calls } = await openApp(
        { width, height: 900 },
        { seed: savedRecord(holdings, { amount: 100, fees: zero }) },
      );
      await openFees(page);
      for (const id of [
        "buyFee-wallet-ZAR",
        "buyMinimum-wallet-ZAR",
        "sellFee-wallet-ZAR",
        "sellMinimum-wallet-ZAR",
      ])
        assert.equal(await page.locator(`#${id}`).inputValue(), "0", id);
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      await page.getByRole("button", { name: "Use old prices anyway" }).click();
      await page.getByText("Totals and funding").first().click();
      const totals = page.getByRole("group", { name: "Trade totals" });
      await totals.waitFor();
      assert.match(await totals.innerText(), /Sell fees\s+ZAR\s0\.00/);
      assert.match(await totals.innerText(), /Buy fees\s+ZAR\s0\.00/);
      assert.ok(calls.length > 0, "analysis ran without any fee input");
      await shot(page, `${width}-default-fees`);
      await page.getByLabel("Buy fee (%)").fill("");
      assert.equal((await saved(page)).wallets[0].fees.buyFee, 0, "an empty fee field saves 0");
      await page.getByLabel("Buy fee (%)").fill("0,5");
      assert.equal((await saved(page)).wallets[0].fees.buyFee, 0.5);
      await context.close();
    }

    // A-5 and C-1: errors name the ticker and take focus; a double click fetches each ticker once.
    {
      const { context, page, calls } = await openApp(
        { width, height: 900 },
        { seed: savedRecord(holdings), status: { BBB: 404 }, delay: 300 },
      );
      // Two clicks in one task, before the disabled fieldset can render.
      await page.evaluate(() => {
        const button = [...document.querySelectorAll("button")].find(
          (b) => b.textContent.trim() === "Analyse portfolio",
        );
        button.click();
        button.click();
      });
      const alert = page.getByRole("alert");
      await alert.waitFor();
      assert.match(await alert.innerText(), /BBB was not found/);
      assert.match(await alert.innerText(), /unchanged/);
      assert.match(await active(page), /DIV#analysis-error/, "focus moves to the error");
      assert.equal(
        calls.length,
        3,
        `each ticker reaches the network once (the lifecycle aborts the superseded run): ${calls}`,
      );
      await shot(page, `${width}-error-404`);
      await context.close();
    }
    {
      const { context, page } = await openApp(
        { width, height: 900 },
        { seed: savedRecord(holdings), status: { AAA: 502 } },
      );
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      await page.getByText(/price service failed \(502\) for AAA/).waitFor();
      await shot(page, `${width}-error-502`);
      await context.close();
    }

    // C-1, C-2, C-3: focus after edit and remove, and the size and spacing of row buttons.
    {
      const { context, page } = await openApp(
        { width, height: 900 },
        { seed: savedRecord(holdings) },
      );
      const edit = page.getByRole("button", { name: "Edit AAA value" });
      const remove = page.getByRole("button", { name: "Remove AAA" });
      const [e, r] = [await edit.boundingBox(), await remove.boundingBox()];
      assert.ok(
        e.width >= 44 && e.height >= 44 && r.width >= 44 && r.height >= 44,
        `44px: ${e.width}x${e.height}`,
      );
      assert.ok(r.x - (e.x + e.width) >= 8, `gap ${r.x - (e.x + e.width)}`);
      const rowHeight = (await page.getByRole("row", { name: /^AAA / }).boundingBox()).height;
      assert.ok(rowHeight <= 56, `row stays compact: ${rowHeight}`);
      await edit.click();
      await page.getByLabel("Value of AAA").fill("250,5");
      await page.keyboard.press("Enter");
      assert.match(await active(page), /edit-button-wallet-ZAR-AAA/, "edit commit returns to Edit");
      assert.equal((await saved(page)).wallets[0].holdings[0].value, 250.5);
      await shot(page, `${width}-after-edit`);
      await remove.click();
      await page.getByText("Removed AAA from ZAR.").waitFor();
      assert.match(await active(page), /Undo/, "remove puts focus on Undo");
      await page.keyboard.press("Enter");
      assert.deepEqual(
        (await saved(page)).wallets[0].holdings.map((h) => h.ticker),
        ["AAA", "BBB", "CCC"],
        "Enter on Undo restores and deletes nothing else",
      );
      assert.doesNotMatch(await active(page), /Remove/, "focus is not left on a Remove button");
      await shot(page, `${width}-after-remove`);
      await context.close();
    }
  }

  // M-2: a semicolon, decimal-comma spreadsheet export imports; a bad row is named.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 });
    const upload = (name, text) =>
      page
        .locator('input[type="file"][aria-label="Import holdings CSV"]')
        .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
    await upload("a.csv", "Ticker;Value (ZAR)\r\nSTX40.JO;1234,50\r\n\r\nNPN;10\r\n\r\n");
    await page.getByRole("button", { name: "Replace", exact: true }).click();
    await page.getByText("Imported 2 holdings into the ZAR wallet.").waitFor();
    assert.deepEqual((await saved(page)).wallets[0].holdings, [
      { ticker: "STX40.JO", value: 1234.5, currency: "ZAR" },
      { ticker: "NPN.JO", value: 10, currency: "ZAR" },
    ]);
    await upload("b.csv", "ticker,value\nAAA,R8000\n");
    await page.getByText(/Row 2: "R8000" is not a valid value/).waitFor();
    assert.equal(
      (await saved(page)).wallets[0].holdings.length,
      2,
      "failed import changes nothing",
    );
    await context.close();
  }
  console.log(
    "PASS app UX: decimal comma, missing fees, errors, focus, targets, double click, CSV",
  );
} finally {
  await browser.close();
}
