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

  // Slice C: first visit intro, wallet line and the portfolio toolbar.
  for (const width of [320, 1440]) {
    const { context, page } = await openApp({ width, height: 900 });
    const intro = page.locator("[data-intro]");
    await intro.waitFor();
    const text = (await intro.innerText()).replace(/\s+/g, " ");
    assert.match(text, /Add holdings to a wallet/);
    assert.match(text, /Set cash and fees/);
    assert.match(text, /Analyse/);
    assert.equal(
      await intro.getByRole("link", { name: "See how it works" }).getAttribute("href"),
      "#/help",
    );
    assert.equal(
      await page.getByRole("combobox", { name: "Symbol" }).getAttribute("placeholder"),
      "AAPL, VOD.L, BTC-USD",
    );
    await page
      .getByText("Each wallet is a separate account. Money stays in the wallet it's in.")
      .waitFor();
    await noOverflow(page, `${width}px first visit`);
    await assertAAA(page, `${width}px first visit`);
    await shot(page, `${width}-first-visit`);
    await addInCard(page, "AAA", "10");
    await card(page).getByRole("cell", { name: "AAA", exact: true }).waitFor();
    assert.equal(await intro.count(), 0, "the intro goes once there is a holding");
    await context.close();
  }
  {
    const seed = record([
      wallet("ZAR", [["AAA", 10]]),
      wallet("USD", [["AAPL", 5]], { amount: 5 }),
      wallet("ZAR", [], { name: "Spare" }),
    ]);
    const { context, page } = await openApp({ width: 1440, height: 900 }, { seed });
    const toolbar = page.getByRole("group", { name: "Portfolio actions" });
    for (const name of [
      "Import holdings CSV",
      "Export holdings CSV",
      "Clear all holdings",
      "Add a wallet",
      "Collapse all",
    ])
      await toolbar.getByText(name).first().waitFor();
    const toolbarBottom = (await toolbar.boundingBox()).y + (await toolbar.boundingBox()).height;
    const firstCard = (await card(page).boundingBox()).y;
    assert.ok(toolbarBottom <= firstCard, "portfolio actions sit above the first wallet");
    assert.equal(
      await page.getByLabel("New wallet name").count(),
      0,
      "the add form opens on demand",
    );
    await toolbar.getByRole("button", { name: "Add a wallet" }).click();
    await page.getByLabel("New wallet name").waitFor();
    await context.close();
  }

  // Slice C: CSV import replaces holdings only, in the Clear all modal pattern.
  {
    const seed = record([
      wallet("ZAR", [["AAA", 10]], { amount: 75 }),
      wallet("USD", [["AAPL", 5]], { amount: 5 }),
    ]);
    seed.wallets[0].fees = { ...zero, buyFee: 0.4 };
    const { context, page, dialogs } = await openApp({ width: 1440, height: 900 }, { seed });
    const upload = (text) =>
      page.locator("#holdings-csv").setInputFiles({
        name: "h.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(text),
      });
    const csv =
      "wallet,symbol,currency,value\nZAR,BBB,ZAR,20\nRetirement,MSFT,USD,30\nRetirement,AAPL,USD,40\n";
    await upload(csv);
    const dialog = page.getByRole("dialog", { name: "Replace all holdings?" });
    await dialog.waitFor();
    await dialog.getByText("Cash and fees are kept.").waitFor();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    assert.deepEqual(
      (await saved(page)).wallets[0].holdings.map((h) => h.ticker),
      ["AAA"],
    );
    await upload(csv);
    await dialog.getByRole("button", { name: "Replace", exact: true }).click();
    await page.getByText("Imported 3 holdings into the ZAR and Retirement wallets.").waitFor();
    const after = await saved(page);
    assert.deepEqual(
      after.wallets.map((w) => [w.name, w.amount, w.fees.buyFee, w.holdings.map((h) => h.ticker)]),
      [
        ["ZAR", 75, 0.4, ["BBB"]],
        ["USD", 5, 0, []],
        ["Retirement", 0, 0, ["MSFT", "AAPL"]],
      ],
    );
    assert.equal(dialogs(), 0, "no browser dialog");
    await context.close();
  }

  // Slice C: errors sit on the field they belong to.
  {
    const { context, page } = await openApp({ width: 390, height: 900 }, { searchStatus: 503 });
    const symbol = page.getByRole("combobox", { name: "Symbol" });
    await symbol.fill("zzz.jo");
    await page.getByText(/^Search unavailable/).waitFor();
    assert.equal(
      await page.getByText("No results").first().isVisible(),
      false,
      "search down is not 'No results'",
    );
    await page.getByLabel(/^Amount held/).fill("10");
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByText(/ZZZ\.JO was not found/).waitFor();
    assert.equal(await symbol.getAttribute("aria-invalid"), "true");
    assert.match(
      await card(page).locator(".bx--form-requirement").innerText(),
      /ZZZ\.JO was not found/,
    );
    assert.equal(await page.evaluate(() => document.activeElement?.id), "ticker-wallet-ZAR");
    assert.equal(await page.getByText("Check your input").count(), 0, "no page-top notice");
    await context.close();
  }

  // Slice C: the undo notice sits in the card that lost the row and waits.
  {
    const seed = record([
      wallet("ZAR", [
        ["AAA", 10],
        ["BBB", 20],
      ]),
      wallet("USD", [["AAPL", 5]], { amount: 5 }),
    ]);
    const { context, page } = await openApp({ width: 390, height: 900 }, { seed });
    await card(page).getByRole("button", { name: "Remove BBB from ZAR" }).click();
    const note = card(page).getByRole("status").filter({ hasText: "Removed BBB from ZAR." });
    await note.waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Undo" })
        .evaluate((el) => document.activeElement === el),
      true,
    );
    await page.clock.fastForward(60_000);
    assert.equal(await note.count(), 1, "stays while focus is on Undo");
    await page.getByLabel("Cash to invest (ZAR)").focus();
    await page.clock.fastForward(14_000);
    assert.equal(await note.count(), 1, "still there before 15 s");
    await page.clock.fastForward(2_000);
    await note.waitFor({ state: "detached" });
    await context.close();
  }
  {
    const seed = record([
      wallet("ZAR", [
        ["AAA", 10],
        ["BBB", 20],
      ]),
    ]);
    const { context, page } = await openApp({ width: 390, height: 900 }, { seed });
    await page.getByRole("button", { name: "Remove AAA from ZAR" }).click();
    await page.getByRole("button", { name: "Undo" }).waitFor();
    await page.getByRole("button", { name: "close" }).press("Enter");
    await page.waitForFunction(() => document.activeElement?.id === "card-heading-wallet-ZAR");
    await context.close();
  }

  // Slice C: plain words and the wallet in what you copy.
  {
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
      wallet("USD", [["AAPL", 100]], { amount: 50 }),
    ]);
    const { context, page } = await openApp({ width: 390, height: 900 }, { seed });
    await analyse(page).click();
    await tradesHeading(page).waitFor();
    const results = page.locator("[data-results]");
    await results.getByRole("heading", { name: "USD wallet" }).waitFor();
    const zarGroup = results.getByRole("heading", { name: "ZAR wallet" });
    await zarGroup.waitFor();
    const body = await results.innerText();
    assert.match(body, /Left over ZAR/);
    assert.doesNotMatch(body, /Residual/);
    assert.match(body, /pt means percentage points/);
    await results.getByRole("button", { name: "Copy trades", exact: true }).click();
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /^ZAR wallet\nSell AAA /,
    );
    assert.match(
      decodeURIComponent(
        (
          await results
            .getByRole("link", { name: "Download CSV", exact: true })
            .getAttribute("href")
        ).split(",")[1],
      ),
      /^step,wallet,side,ticker,currency,amount,estimated_fee\n1,ZAR,/,
    );
    await context.close();
  }

  // Every wallet gets a section in the results; a wallet with no trades says why.
  for (const width of [320, 1440]) {
    const wal = (c, h, amount) => wallet(c, h, { amount });
    const seed = record([
      wal(
        "ZAR",
        [
          ["AAA", 5000],
          ["BBB", 100],
          ["CCC", 100],
        ],
        0,
      ),
      wal(
        "USD",
        [
          ["AAPL", 300],
          ["MSFT", 100],
        ],
        200,
      ),
      wal(
        "GBP",
        [
          ["VOD", 50],
          ["GLEN", 50],
        ],
        100,
      ),
    ]);
    seed.wallets.forEach(
      (w) => (w.fees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 }),
    );
    currencies.VOD = currencies.GLEN = "GBP";
    const { context, page } = await openApp({ width, height: 900 }, { seed });
    await analyse(page).click();
    await tradesHeading(page).waitFor();
    const results = page.locator("[data-results]");
    for (const name of ["ZAR wallet", "USD wallet", "GBP wallet"])
      await results.getByRole("heading", { name, exact: true }).waitFor();
    const section = (name) => results.getByRole("region", { name, exact: true });
    const usd = (await section("USD wallet").innerText()).replace(/\s+/g, " ");
    assert.match(
      usd,
      /No trades\. .*already at or above target.*money can't move to other wallets.*US\$200\.00 stays as cash\./,
    );
    const gbp = (await section("GBP wallet").innerText()).replace(/\s+/g, " ");
    assert.match(gbp, /GLEN/, "the GBP section carries the GLEN fee reason");
    assert.equal(gbp.match(/GLEN/g).length, 1, "said once");
    assert.match(gbp, /estimated fee is over 1%/);
    const text = (await results.innerText()).replace(/\s+/g, " ");
    assert.equal(text.match(/GLEN/g)?.length, 1, "named once, in its wallet");
    assert.equal(
      await results.locator(":scope > div > div > section > p:has-text('Not planned')").count(),
      0,
      "no global skipped line",
    );
    assert.equal(await results.getByText("Sale proceeds:").count(), 0, "no global proceeds notice");
    assert.match(await section("ZAR wallet").innerText(), /Buys use ZAR\s[\d.,]+ from sales/);
    // Spacing: the intro and each wallet heading are not jammed together.
    const gap = await page.evaluate(() => {
      const intro = document.querySelector(".trades-intro").getBoundingClientRect();
      const first = document.querySelector("section.wallet").getBoundingClientRect();
      return first.top - intro.bottom;
    });
    assert.ok(gap >= 24, `clear space before the first wallet: ${gap}`);
    await noOverflow(page, `${width}px wallet sections`);
    await assertAAA(page, `${width}px wallet sections`);
    await context.close();
  }

  console.log("PASS UX flow");
} finally {
  await browser.close();
}
