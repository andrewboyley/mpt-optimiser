import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { addInCard, card } from "./fixtures/cards.mjs";
import { chromium } from "playwright";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// A ZAR and a USD holding with a wallet each: home-currency analysis and
// per-wallet totals. /api/history, /api/fx and /api/search are stubbed. Needs the Vite server.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const currencies = { "NPN.JO": "ZAR", AAPL: "USD" };
const json = (route, body) =>
  route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const external = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    const symbol = url.searchParams.get("symbol");
    if (url.pathname === "/api/search") return json(route, { results: [] });
    if (url.pathname === "/api/fx") {
      assert.equal(`${url.searchParams.get("base")}${url.searchParams.get("quote")}`, "USDZAR");
      return json(route, {
        ...historyMeta("USDZAR", { currency: "ZAR" }),
        observations: syntheticSessionDates.map((date) => ({ date, close: 18.5 })),
      });
    }
    if (url.pathname !== "/api/history") return route.continue();
    return json(route, {
      ...historyMeta(symbol, { currency: currencies[symbol] }),
      observations: syntheticSessionDates.map((date, i) => ({
        date,
        close: 100 + i / 10 + 5 * Math.sin(i / 7 + symbol.charCodeAt(1)),
      })),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.goto(baseURL);

  // Each holding is added in a card of its own currency.
  await addInCard(page, "NPN.JO", "10");
  await card(page).getByRole("cell", { name: "NPN.JO", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add a wallet" }).click();
  await page.getByLabel("New wallet name").fill("US");
  await page.getByRole("combobox", { name: "Currency" }).fill("USD");
  await page.getByRole("option", { name: /USD — / }).click();
  await page.getByRole("button", { name: "Add wallet" }).click();
  await addInCard(page, "AAPL", "10", "US wallet (USD)");
  await card(page, "US wallet (USD)").getByRole("cell", { name: "AAPL", exact: true }).waitFor();
  await page.getByLabel("Cash to invest (ZAR)").fill("2000");
  await page.getByLabel("Cash to invest (USD)").fill("200");

  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Use old prices anyway" }).click();
  await page.getByText("Measured in ZAR").waitFor();
  await page.getByRole("heading", { name: "Proposed trades" }).waitFor();
  assert.equal(await page.getByText(/need the next update/).count(), 0, "no interim block");

  const region = page.getByRole("region", { name: "Proposed trades" });
  // Every amount stays in the currency it is paid or received in; nothing is shown in the home currency.
  const rows = (await region.getByRole("table").locator("tbody tr").allInnerTexts()).map((row) =>
    row.replace(/\s+/g, " ").trim(),
  );
  const usdRows = rows.filter((row) => / AAPL /.test(row));
  const zarRows = rows.filter((row) => / NPN\.JO /.test(row));
  assert.ok(usdRows.length && zarRows.length, `trades for both holdings: ${rows}`);
  for (const row of usdRows)
    (assert.match(row, /US\$[\d,.]+/, row), assert.doesNotMatch(row, /ZAR/, row));
  for (const row of zarRows)
    (assert.match(row, /ZAR [\d,.]+/, row), assert.doesNotMatch(row, /US\$/, row));
  await page.evaluate(() =>
    document.querySelectorAll("details.totals").forEach((d) => (d.open = true)),
  );
  const totals = (await region.getByRole("group", { name: "Trade totals US" }).innerText()).replace(
    /\s+/g,
    " ",
  );
  assert.doesNotMatch(totals, /ZAR/, "the USD wallet totals stay in USD");
  assert.doesNotMatch(
    (await region.innerText()).replace(/\s+/g, " "),
    /in ZAR|home currency/i,
    "no home-currency figures in the trade section",
  );

  for (const name of ["ZAR", "US"])
    await region.getByRole("group", { name: `Trade totals ${name}` }).waitFor();
  assert.deepEqual(external, [], "no external requests");
  await context.close();
  console.log("multi-currency e2e passed");
} finally {
  await browser.close();
}
