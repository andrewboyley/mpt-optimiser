import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { fourWallets, routeApi } from "./fixtures/four-wallets.mjs";

// Moving around a long Proposed trades section: a wallet strip with jump links, a disclosure per
// wallet, a one-line summary, and copy and CSV for one wallet. Stubbed APIs; needs the Vite server.
// SHOTS_DIR saves screenshots.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const shots = process.env.SHOTS_DIR;
if (shots) await mkdir(shots, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], {
  encoding: "utf8",
}).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath())
    ? {}
    : { executablePath: systemChromium || undefined }),
});
const flat = (text) => text.replace(/\s+/g, " ").trim();
const json = (route, body) =>
  route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });

async function open(width) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
  });
  const external = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) external.push(url.href);
    return routeApi(route, baseURL, json);
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: baseURL,
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
  await page.addInitScript(
    (value) =>
      localStorage.getItem("portfolio") ||
      localStorage.setItem("portfolio", value),
    JSON.stringify(fourWallets()),
  );
  await page.goto(baseURL);
  await page.getByRole("button", { name: "Analyse portfolio" }).first().click();
  const region = page.getByRole("region", { name: "Proposed trades" });
  await region.waitFor();
  return { context, page, region, external };
}

try {
  for (const width of [320, 1440]) {
    const { context, page, region, external } = await open(width);

    // A strip names every wallet with its status and links to its section.
    const strip = region.getByRole("navigation", {
      name: "Wallets in proposed trades",
    });
    const links = await strip.getByRole("link").all();
    assert.deepEqual(
      (await Promise.all(links.map((l) => l.innerText()))).map(flat),
      [
        "ZAR wallet 3 trades",
        "TFSA wallet (ZAR) 2 trades",
        "USD wallet No trades, 1 skipped",
        "GBP wallet No trades",
      ],
    );
    for (const link of links) {
      assert.ok(
        (await link.boundingBox()).height >= 44 - 0.5,
        "44px strip links",
      );
    }

    // Wallets with trades fold; one with none shows its reason and has nothing to fold.
    const toggle = (name) => region.getByRole("button", { name, exact: true });
    assert.equal(
      await toggle("ZAR wallet").getAttribute("aria-expanded"),
      "true",
    );
    assert.equal(
      await toggle("TFSA wallet (ZAR)").getAttribute("aria-expanded"),
      "true",
    );
    assert.equal(await toggle("USD wallet").count(), 0);
    assert.equal(await toggle("GBP wallet").count(), 0);
    const zar = region.getByRole("region", { name: "ZAR wallet", exact: true });
    const usd = region.getByRole("region", { name: "USD wallet", exact: true });
    assert.match(await usd.innerText(), /No trades\. KO could not be traded/);
    assert.doesNotMatch(
      await region
        .getByRole("region", { name: "GBP wallet", exact: true })
        .innerText(),
      /buys are limited/,
      "no limit note on a wallet with no cash and no trades",
    );
    await zar.getByRole("table").waitFor();

    // The one-line summary stays when the wallet is folded, and the table goes.
    const line = flat(await zar.locator(".wallet-line").innerText());
    assert.match(
      line,
      /^Sell ZAR 5,804\.75 · Buy ZAR 6,941\.01 · Fees ZAR 63\.73 · Left over ZAR 0\.01$/,
    );
    await toggle("ZAR wallet").click();
    assert.equal(
      await zar.getByRole("table").count(),
      0,
      "folded wallet shows no table",
    );
    assert.equal(flat(await zar.locator(".wallet-line").innerText()), line);
    await toggle("ZAR wallet").click();
    await zar.getByRole("table").waitFor();

    // The full totals are on demand.
    const totals = zar.getByRole("group", { name: "Trade totals ZAR" });
    assert.equal(await totals.isVisible(), false, "totals start closed");
    await zar.getByText("Totals and funding").click();
    assert.match(
      flat(await totals.innerText()),
      /Sales ZAR 5,804\.75 Sell fees ZAR 29\.02/,
    );

    // The keyboard folds and opens a wallet.
    await toggle("ZAR wallet").focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await toggle("ZAR wallet").getAttribute("aria-expanded"),
      "false",
    );
    await page.keyboard.press("Space");
    assert.equal(
      await toggle("ZAR wallet").getAttribute("aria-expanded"),
      "true",
    );

    // A jump link opens a folded wallet and puts focus on its heading.
    await toggle("TFSA wallet (ZAR)").click();
    await strip.getByRole("link", { name: /^TFSA wallet/ }).click();
    assert.equal(
      await toggle("TFSA wallet (ZAR)").getAttribute("aria-expanded"),
      "true",
    );
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "wallet-wallet-TFSA",
    );
    await strip.getByRole("link", { name: /^GBP wallet/ }).click();
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "wallet-wallet-GBP",
    );

    // Copy and CSV for one wallet carry only its trades, named after it.
    const tfsa = region.getByRole("region", {
      name: "TFSA wallet (ZAR)",
      exact: true,
    });
    await tfsa
      .getByRole("button", { name: "Copy trades for TFSA wallet (ZAR)" })
      .click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(
      copied,
      /^TFSA wallet \(ZAR\)\nBuy III \d+\.\d\d ZAR\nBuy GGG \d+\.\d\d ZAR$/,
    );
    const csv = tfsa.getByRole("link", {
      name: "Download CSV for TFSA wallet (ZAR)",
    });
    assert.equal(await csv.getAttribute("download"), "trades-tfsa.csv");
    const body = decodeURIComponent(
      (await csv.getAttribute("href")).split(",")[1],
    );
    assert.doesNotMatch(body, /AAA|FFF|EEE/);
    assert.match(
      body,
      /^step,wallet,side,ticker,currency,amount,estimated_fee\n1,TFSA,buy,III,ZAR,/,
    );
    assert.equal(
      await usd.getByRole("button", { name: /^Copy trades for/ }).count(),
      0,
      "a wallet with no trades has nothing to copy",
    );
    // The whole-plan actions stay.
    await region
      .getByRole("button", { name: "Copy trades", exact: true })
      .waitFor();
    await region
      .getByRole("link", { name: "Download CSV", exact: true })
      .waitFor();

    // Headings stay in order and every wallet region is named.
    assert.deepEqual(
      await region
        .locator("h3, h4")
        .evaluateAll((hs) => hs.map((h) => h.tagName)),
      ["H3", "H4", "H4", "H4", "H4"],
    );
    for (const control of await region
      .locator("nav a, .wallet-head button, .wallet-head a, summary")
      .all()) {
      if (!(await control.isVisible())) continue;
      assert.ok(
        (await control.boundingBox()).height >= 44 - 0.5,
        "44px targets",
      );
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `no horizontal overflow at ${width}`,
    );
    if (shots)
      await region.screenshot({ path: `${shots}/after-${width}-trades.png` });
    await assertAAA(page, `${width}px trades navigation`);
    assert.deepEqual(external, [], "no external requests");
    await context.close();
  }

  // One wallet needs no strip and no per-wallet actions.
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 800 },
    });
    await context.route("**/*", (route) => routeApi(route, baseURL, json));
    const page = await context.newPage();
    await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
    const record = fourWallets();
    record.wallets = [record.wallets[0]];
    await page.addInitScript(
      (value) =>
        localStorage.getItem("portfolio") ||
        localStorage.setItem("portfolio", value),
      JSON.stringify(record),
    );
    await page.goto(baseURL);
    await page
      .getByRole("button", { name: "Analyse portfolio" })
      .first()
      .click();
    const region = page.getByRole("region", { name: /^Proposed trades/ });
    await region.getByRole("table").waitFor();
    assert.equal(
      await region.getByRole("navigation").count(),
      0,
      "no strip for one wallet",
    );
    assert.equal(
      await region.getByRole("button", { name: /^Copy trades for/ }).count(),
      0,
    );
    await context.close();
  }
  console.log("trades navigation: ok");
} finally {
  await browser.close();
}
