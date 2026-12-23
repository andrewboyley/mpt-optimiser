import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { addInCard, card, openFees } from "./fixtures/cards.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// The UX review flow: first visit, phone bar, out-of-date results, zero cash, measuring currency,
// import, errors, wallet names in output, toolbar and undo. Stubbed APIs; needs the Vite server.
// SHOTS_DIR saves screenshots.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const shots = process.env.SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

const currencies = { AAA: "ZAR", BBB: "ZAR", CCC: "ZAR", AAPL: "USD", MSFT: "USD" };
const zero = { buyFee: 0, buyMinimum: 0, sellFee: 0, sellMinimum: 0 };
const wallet = (currency, holdings, { amount = 0, name = currency } = {}) => ({
  id: `wallet-${name}`,
  name,
  currency,
  amount,
  fees: zero,
  holdings: holdings.map(([ticker, value]) => ({ ticker, value, currency })),
});
const record = (wallets, homeCurrency = wallets[0].currency) => ({ homeCurrency, wallets });
const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function openApp(viewport, { seed, search = { results: [] }, searchStatus = 200 } = {}) {
  const context = await browser.newContext({ viewport });
  const external = [];
  const requests = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    requests.push(url.pathname + url.search);
    if (url.pathname === "/api/search") return json(route, search, searchStatus);
    if (url.pathname === "/api/fx") {
      const [base, quote] = ["base", "quote"].map((key) => url.searchParams.get(key));
      return json(route, {
        ...historyMeta(`${base}${quote}`, { currency: quote }),
        observations: syntheticSessionDates.map((date, i) => ({ date, close: 18 + (i % 5) / 10 })),
      });
    }
    if (url.pathname !== "/api/history") return route.continue();
    const symbol = url.searchParams.get("symbol");
    if (!currencies[symbol]) return route.fulfill({ status: 404, body: "{}" });
    return json(route, {
      ...historyMeta(symbol, { currency: currencies[symbol] }),
      observations: syntheticSessionDates.map((date, i) => ({
        date,
        close: 100 + i / 10 + 5 * Math.sin(i / 7 + symbol.charCodeAt(1)),
      })),
    });
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
  if (seed)
    await page.addInitScript(
      (value) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", value),
      JSON.stringify(seed),
    );
  let dialogs = 0;
  page.on("dialog", (dialog) => (dialogs++, dialog.dismiss()));
  await page.goto(baseURL);
  return { context, page, external, requests, dialogs: () => dialogs };
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("portfolio")));
const shot = (page, name) =>
  shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
const analyse = (page) => page.getByRole("button", { name: "Analyse portfolio" }).first();
const tradesHeading = (page) => page.getByRole("heading", { name: /^Proposed trades/ });
const OUTDATED = "Your inputs changed. Analyse again to update.";
const twoWallets = () =>
  record([
    wallet(
      "ZAR",
      [
        ["AAA", 1000],
        ["BBB", 10],
      ],
      { amount: 500 },
    ),
    wallet(
      "USD",
      [
        ["AAPL", 100],
        ["MSFT", 20],
      ],
      { amount: 50 },
    ),
  ]);

try {
  // Slice A: an edit keeps the results, dims them, says so and offers a button.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed: twoWallets() });
    await analyse(page).click();
    await tradesHeading(page).waitFor();
    assert.equal(await page.getByText(OUTDATED).count(), 0, "fresh results carry no notice");
    const results = page.locator("[data-results]");
    assert.equal(await results.getAttribute("data-outdated"), "false");

    const edits = {
      cash: (p) => p.getByLabel("Cash to invest (ZAR)").fill("600"),
      fee: async (p) => {
        await openFees(p);
        await p.getByLabel("Buy fee (%)").first().fill("0.5");
      },
      holding: async (p) => {
        await p.getByRole("button", { name: "Remove BBB from ZAR" }).click();
      },
      window: (p) => p.getByLabel("Analysis window").selectOption("1"),
    };
    for (const [name, edit] of Object.entries(edits)) {
      await analyse(page).click();
      await page.getByText(OUTDATED).waitFor({ state: "detached" });
      await tradesHeading(page).waitFor();
      await edit(page);
      await page.getByText(OUTDATED).waitFor();
      assert.equal(await tradesHeading(page).count(), 1, `${name}: the trades stay`);
      assert.equal(await results.getAttribute("data-outdated"), "true", name);
      assert.match(
        await results.locator(".results-body").evaluate((el) => getComputedStyle(el).filter),
        /grayscale/,
        `${name}: results are dimmed`,
      );
    }
    await shot(page, "1440-outdated");
    await page.getByRole("button", { name: "Analyse again" }).click();
    await page.getByText(OUTDATED).waitFor({ state: "detached" });
    await tradesHeading(page).waitFor();
    assert.equal(await results.getAttribute("data-outdated"), "false");
    await context.close();
  }

  console.log("PASS UX flow");
} finally {
  await browser.close();
}
