import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// Wallets, per-currency fees, a ZAR wallet with a USD holding analysing in the home currency and legacy migration. Needs the Vite server.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

// Hand-written provider answers: the currency each symbol reports.
const currencies = { AAPL: "USD", MSFT: "USD", "NPN.JO": "ZAR", BTC_NOT: "USD" };

async function openApp(width, { seed } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const history = [];
  const external = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname === "/api/fx") {
      const base = url.searchParams.get("base");
      const quote = url.searchParams.get("quote");
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ...historyMeta(`${base}${quote}`, { currency: quote }),
          observations: syntheticSessionDates.map((date, i) => ({
            date,
            close: 18 + (i % 5) / 10,
          })),
        }),
      });
    }
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    history.push(symbol);
    if (!currencies[symbol]) return route.fulfill({ status: 404, body: "{}" });
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ...historyMeta(symbol, { currency: currencies[symbol] }),
        observations: syntheticSessionDates.map((date, i) => ({
          date,
          close: 100 + i / 10 + 5 * Math.sin(i / 7 + symbol.charCodeAt(1)),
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
  return { context, page, history, external };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const add = async (page, symbol, value) => {
  await page.getByLabel("Symbol").fill(symbol);
  await page.getByLabel("Value", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Add holding" }).click();
};

try {
  for (const width of [320, 390, 1440]) {
    // A new portfolio: one empty default wallet and no external requests.
    {
      const { context, page, external } = await openApp(width);
      assert.equal(await page.getByLabel("ZAR wallet").inputValue(), "0");
      assert.equal(
        await page.getByRole("button", { name: "Remove ZAR wallet" }).isDisabled(),
        true,
        "the last wallet cannot be removed",
      );
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `no overflow at ${width}px`,
      );
      await assertAAA(page, `${width}px wallets`);
      assert.deepEqual(external, []);
      await context.close();
    }

    // A holding in a new currency adds a locked wallet and fees for it; the add loads its currency.
    {
      const { context, page, history } = await openApp(width);
      await add(page, "aapl", "1234.5");
      await page.getByRole("cell", { name: "AAPL", exact: true }).waitFor();
      await page.getByRole("cell", { name: "US$1,234.50" }).waitFor();
      assert.deepEqual(history, ["AAPL"]);
      await page.getByLabel("USD wallet").waitFor();
      assert.equal(
        await page.getByRole("button", { name: "USD wallet stays while USD is held" }).isDisabled(),
        true,
      );
      await page.getByRole("button", { name: "Fees", exact: true }).click();
      await page.getByText("USD rates").waitFor();
      await page.getByLabel("Buy minimum fee (USD)").fill("1.5");
      const record = await saved(page);
      assert.equal(record.fees.USD.buyMinimum, 1.5);
      assert.equal(record.fees.ZAR.buyMinimum, 0);
      assert.deepEqual(
        record.holdings.map((h) => [h.ticker, h.currency, h.exchange, h.type]),
        [["AAPL", "USD", "Test Exchange", "EQUITY"]],
      );

      // The ZAR wallet and the USD holding analyse in the ZAR home currency.
      history.length = 0;
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
      await page.getByText("Home currency: ZAR").waitFor();
      await page.getByRole("heading", { name: "Proposed trades" }).waitFor();

      // Removing the unused ZAR wallet leaves one currency, and analysis runs.
      await page.getByRole("button", { name: "Remove ZAR wallet" }).click();
      await add(page, "msft", "500");
      await page.getByRole("cell", { name: "MSFT", exact: true }).waitFor();
      await page.getByRole("button", { name: "Analyse portfolio" }).click();
      await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
      await page.getByRole("heading", { name: "Proposed trades (USD)" }).waitFor();
      await assertAAA(page, `${width}px usd results`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await context.close();
    }

    // Wallets: pick a currency from the list, remove an unused one; the list has no crypto.
    {
      const { context, page } = await openApp(width);
      const input = page.getByRole("combobox", { name: "Add a wallet" });
      await input.fill("eur");
      await page.getByRole("option", { name: /EUR — Euro/ }).click();
      await page.getByRole("button", { name: "Add wallet" }).click();
      await page.getByLabel("EUR wallet").waitFor();
      await input.fill("EUR");
      assert.equal(
        await page.getByRole("option", { name: /EUR — / }).count(),
        0,
        "no duplicate wallets",
      );
      await input.fill("BTC");
      assert.equal(
        await page.getByRole("option", { name: /BTC/ }).count(),
        0,
        "crypto is not offered",
      );
      await page.getByRole("button", { name: "Remove EUR wallet" }).click();
      assert.equal(await page.getByLabel("EUR wallet").count(), 0);
      assert.deepEqual((await saved(page)).wallets, [{ currency: "ZAR", amount: 0 }]);
      await context.close();
    }

    // An unconfirmed symbol fails the add with a clear message and saves nothing.
    {
      const { context, page } = await openApp(width);
      await add(page, "NOPE", "5");
      await page.getByText(/NOPE was not found/).waitFor();
      assert.equal((await saved(page))?.holdings?.length ?? 0, 0);
      await context.close();
    }

    // An earlier saved record is JSE data: .JO symbols, ZAR, the cash as the ZAR wallet and the fees as ZAR fees.
    {
      const { context, page } = await openApp(width, {
        seed: { holdings: [{ ticker: "NPN", value: 7 }], cashToInvest: 40, buyFee: 0.25 },
      });
      await page.getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
      assert.equal(await page.getByLabel("ZAR wallet").inputValue(), "40");
      await page.getByRole("button", { name: "Fees", exact: true }).click();
      assert.equal(await page.getByLabel("Buy fee (%)").inputValue(), "0.25");
      await context.close();
    }
  }
  console.log(
    "PASS wallets at 320/390/1440: default and auto wallets, per-currency fees, ZAR wallet with a USD holding analysing in ZAR, USD-only analysis, crypto refused, legacy migration, no external requests",
  );
} finally {
  await browser.close();
}
