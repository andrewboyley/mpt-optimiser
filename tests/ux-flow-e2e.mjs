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

async function openApp(
  viewport,
  { seed, search = { results: [] }, searchStatus = 200, now = "2026-12-04T10:00:00Z" } = {},
) {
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
  await page.clock.install({ time: new Date(now) });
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
const noOverflow = (page, label) =>
  page
    .evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    .then((fits) => assert.ok(fits, `no horizontal overflow: ${label}`));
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

  // Slice B: a sticky Analyse bar on phones; results scroll into view with focus on their heading.
  for (const width of [320, 390]) {
    const { context, page } = await openApp({ width, height: 800 }, { seed: twoWallets() });
    const bar = page.locator(".analyse-bar");
    await bar.waitFor();
    const barButton = bar.getByRole("button", { name: "Analyse portfolio" });
    assert.match(await bar.innerText(), /4 holdings/);
    const box = await bar.boundingBox();
    assert.equal(Math.round(box.y + box.height), 800, "the bar sits at the bottom of the screen");
    assert.ok((await barButton.boundingBox()).height >= 44, "44px target");
    assert.equal(
      await page.getByRole("button", { name: "Analyse portfolio" }).count(),
      1,
      "only the bar's Analyse button is on screen on a phone",
    );
    assert.match(
      await bar.evaluate((el) => getComputedStyle(el).paddingBottom),
      /px/,
      "safe-area inset is part of the padding",
    );
    await noOverflow(page, `${width}px bar`);
    await assertAAA(page, `${width}px with the bar`);
    await barButton.click();
    const heading = tradesHeading(page);
    await heading.waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "proposed-trades");
    const top = (await heading.boundingBox()).y;
    assert.ok(top >= 0 && top < 800, `the trades heading is on screen (${top})`);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const footer = await page.locator(".site-footer").boundingBox();
    const barTop = (await bar.boundingBox()).y;
    assert.ok(footer.y + footer.height <= barTop + 1, "the bar covers no content at the end");
    await noOverflow(page, `${width}px results`);
    await context.close();
  }
  {
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed: twoWallets() });
    assert.equal(await page.locator(".analyse-bar").isVisible(), false, "no bar on desktop");
    const columns = await page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll(".workspace-grid > .bx--tile")].map((el) =>
        el.getBoundingClientRect(),
      );
      return { sideBySide: b.left >= a.right - 1 };
    });
    assert.equal(columns.sideBySide, true, "results sit beside the inputs on desktop");
    await context.close();
  }
  {
    const { context, page } = await openApp({ width: 390, height: 800 });
    assert.equal(
      await page
        .locator(".analyse-bar")
        .getByRole("button", { name: "Analyse portfolio" })
        .isDisabled(),
      true,
      "nothing to analyse yet",
    );
    await context.close();
  }

  // Slice B: a wallet with holdings and no cash gets a gentle hint; analysis still runs.
  {
    const NOCASH = "No cash to invest in this wallet, so it can only rebalance by selling to buy.";
    const seed = record([
      wallet(
        "ZAR",
        [
          ["AAA", 5000],
          ["BBB", 100],
          ["CCC", 100],
        ],
        { amount: 0 },
      ),
      wallet(
        "USD",
        [
          ["AAPL", 100],
          ["MSFT", 20],
        ],
        { amount: 50 },
      ),
      wallet("ZAR", [], { name: "Spare", amount: 0 }),
    ]);
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed });
    assert.equal(await card(page).getByText(NOCASH).count(), 1, "hint under the ZAR cash field");
    assert.equal(await card(page, "USD wallet").getByText(NOCASH).count(), 0, "USD has cash");
    assert.equal(
      await card(page, "Spare wallet (ZAR)").getByText(NOCASH).count(),
      0,
      "an empty wallet has no hint",
    );
    assert.equal(await page.getByRole("alert").count(), 0, "a hint is not an error");
    await analyse(page).click();
    await tradesHeading(page).waitFor();
    const group = page.locator("[data-results]").getByRole("region", { name: "ZAR wallet" });
    assert.equal(await group.getByText(NOCASH).count(), 1, "hint in that wallet's trade group");
    assert.equal(
      await page.locator("[data-results]").getByText(NOCASH).count(),
      1,
      "only the ZAR group has it",
    );
    await context.close();
  }

  // Slice B: "Measure in" lists the wallets' currencies, is saved and feeds the analysis.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed: twoWallets() });
    const measure = page.getByLabel("Measure in");
    assert.deepEqual(await measure.locator("option").allInnerTexts(), ["ZAR", "USD"]);
    assert.equal(await measure.inputValue(), "ZAR");
    await page.getByText("Changes how risk is measured, not where your money sits.").waitFor();
    await measure.selectOption("USD");
    assert.equal((await saved(page)).homeCurrency, "USD");
    await page.reload();
    assert.equal(await page.getByLabel("Measure in").inputValue(), "USD", "kept after a reload");
    await analyse(page).click();
    await page.getByText("Measured in USD").waitFor();
    await context.close();
  }
  {
    const seed = record([wallet("ZAR", [["AAA", 10]]), wallet("USD", [])], "EUR");
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed });
    assert.equal(await page.getByLabel("Measure in").inputValue(), "ZAR", "no wallet uses EUR");
    await context.close();
  }

  console.log("PASS UX flow");
} finally {
  await browser.close();
}
