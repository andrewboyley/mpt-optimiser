import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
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
    if (url.pathname === "/api/search") return route.fulfill({ status: 503, body: "{}" });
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

  for (const [symbol, value] of [
    ["NPN.JO", "10"],
    ["AAPL", "10"],
  ]) {
    await page.getByLabel("Symbol").fill(symbol);
    await page.getByLabel("Value", { exact: true }).fill(value);
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByRole("cell", { name: symbol, exact: true }).waitFor();
  }
  await page.getByLabel("ZAR wallet").fill("2000");
  await page.getByLabel("USD wallet").fill("200");

  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page.getByText("Home currency: ZAR").waitFor();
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
  const totals = (
    await region.getByRole("group", { name: "Trade totals USD" }).innerText()
  ).replace(/\s+/g, " ");
  assert.doesNotMatch(totals, /ZAR/, "the USD wallet totals stay in USD");
  assert.doesNotMatch(
    (await region.innerText()).replace(/\s+/g, " "),
    /in ZAR|home currency/i,
    "no home-currency figures in the trade section",
  );

  for (const currency of ["ZAR", "USD"])
    await region.getByRole("group", { name: `Trade totals ${currency}` }).waitFor();
  assert.deepEqual(external, [], "no external requests");
  await context.close();
  console.log("multi-currency e2e passed");
} finally {
  await browser.close();
}
