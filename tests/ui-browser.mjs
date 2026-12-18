import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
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

const observations = (date, index) => ({ date, close: 100 + index / 10 });
const historyBody = (symbol, delayed) =>
  JSON.stringify({
    provider: "yahoo",
    symbol: `${symbol}.JO`,
    currency: "ZAR",
    sourceCurrency: "ZAc",
    timezone: "Africa/Johannesburg",
    adjustment: "adjusted-close",
    retrievedAt: "2026-12-04T10:00:00.000Z",
    observations: syntheticSessionDates.map(observations),
    delayed,
  });

async function openApp(viewport, options = {}) {
  const context = await browser.newContext({ viewport, ...options });
  const external = [];
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname === "/api/history") {
      await gate;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: historyBody(url.searchParams.get("symbol")),
      });
    }
    return route.continue();
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-04T10:00:00Z") });
  await page.goto(baseURL);
  return { context, page, external, release };
}

const shot = (page, name) =>
  shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

try {
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    const { context, page, external, release } = await openApp({ width, height });
    await shot(page, `${width}-empty`);
    await assertAAA(page, `${width}px empty`);

    for (const name of ["Import holdings CSV", "Export holdings CSV", "Holdings actions"]) {
      const box = await page
        .locator("button, a, label.bx--btn")
        .filter({ hasText: name })
        .or(page.locator(`[aria-label="${name}"]`))
        .first()
        .boundingBox();
      assert.ok(
        box.height >= 44 && box.width >= 44,
        `${name} is 44px at ${width}px: ${box.height}`,
      );
    }
    const heights = await page.evaluate(() =>
      ["Import holdings CSV", "Export holdings CSV"].map(
        (t) =>
          [...document.querySelectorAll(".button-row .bx--btn")]
            .find((b) => b.textContent.includes(t))
            .getBoundingClientRect().height,
      ),
    );
    assert.deepEqual(heights, [48, 48], `Import and Export are 48px at ${width}px`);
    const margin = await page.evaluate(() => ({
      h1: document.querySelector("h1").getBoundingClientRect().left,
      tile: document.querySelector(".bx--tile").getBoundingClientRect().left,
    }));
    if (width < 672) assert.deepEqual(margin, { h1: 16, tile: 16 }, "16px page margin");
    assert.ok(await page.getByText("Add a holding to analyse.").isVisible());

    // Validation: invalid input shows an alert beside the field and keeps the stored value.
    const cash = page.getByLabel("Cash to invest (ZAR)");
    await cash.fill("-5");
    await page.getByRole("alert").filter({ hasText: "non-negative" }).waitFor();
    assert.equal(await cash.getAttribute("aria-invalid"), "true");
    await shot(page, `${width}-validation`);
    await assertAAA(page, `${width}px validation`);
    await cash.fill("100");

    await page.getByLabel("Ticker").fill("NPN");
    await page.getByLabel("Value (ZAR)").fill("500");
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByRole("row", { name: /NPN 500.00/ }).waitFor();
    await page.getByLabel("Ticker").fill("../BAD");
    await page.getByRole("button", { name: "Add holding" }).click();
    await page.getByText("valid JSE ticker").waitFor();
    await shot(page, `${width}-ticker-error`);
    await assertAAA(page, `${width}px ticker-error`);

    await page.getByRole("button", { name: "Analyse portfolio" }).click();
    await page.getByText("Needed before analysing.").first().waitFor();
    await page.getByLabel("Buy fee (%)").waitFor({ state: "visible" });
    for (const label of [
      "Buy fee (%)",
      "Buy minimum fee (ZAR)",
      "Sell fee (%)",
      "Sell minimum fee (ZAR)",
    ])
      await page.getByLabel(label).fill("0.5");

    // Loading: the request is held until released, so the pending state is observable.
    await page.getByRole("button", { name: "Analyse portfolio" }).click();
    await page.getByText("Fetching market history").waitFor();
    assert.ok(await page.getByRole("button", { name: "Analyse portfolio" }).isDisabled());
    await shot(page, `${width}-loading`);
    await assertAAA(page, `${width}px loading`);
    release();

    // Stale: the latest completed session is missing under the fixed clock.
    await page.getByText(/explicitly allow stale data/).waitFor();
    await shot(page, `${width}-stale-offer`);
    await assertAAA(page, `${width}px stale-offer`);
    await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
    await page.getByText("Stale: prices to 2026-12-02").waitFor();
    await page.getByRole("heading", { name: "Proposed trades (ZAR)" }).waitFor();
    assert.equal(
      await page.evaluate(() => document.activeElement?.id),
      "proposed-trades",
      "focus moves to the trades after analysis",
    );
    await shot(page, `${width}-results`);
    await assertAAA(page, `${width}px results`);

    assert.ok(await noOverflow(page), `no horizontal overflow at ${width}px`);
    assert.deepEqual(external, [], "no external requests");
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((font) => font.status === "loaded").map((f) => f.family);
    });
    assert.ok(
      fonts.some((family) => family.includes("IBM Plex Sans")),
      "bundled Plex Sans loads",
    );
    await context.close();
  }

  // Keyboard: skip link first, every control reachable, visible focus ring.
  {
    const { context, page } = await openApp({ width: 1440, height: 900 });
    await page.keyboard.press("Tab");
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Skip to main/);
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      seen.add(
        await page.evaluate(
          () =>
            document.activeElement.getAttribute("aria-label") ||
            document.activeElement.id ||
            document.activeElement.textContent.trim(),
        ),
      );
    }
    for (const name of ["cash-to-invest", "holding-ticker", "analysis-window"])
      assert.ok(seen.has(name), `Tab reaches ${name}`);
    assert.ok(seen.has("Import holdings CSV"), "Tab reaches CSV import");
    assert.ok(
      [...seen].some((id) => /-button$/.test(id)),
      "Tab reaches the fees toggle",
    );
    assert.ok(seen.has("Holdings actions"), "Tab reaches the holdings menu");
    await page.getByRole("button", { name: "Fees", exact: true }).click();
    await page.getByLabel("Buy fee (%)").waitFor();
    await page.getByLabel("Ticker").focus();
    const outline = await page
      .getByLabel("Ticker")
      .evaluate((el) => getComputedStyle(el).outlineStyle + getComputedStyle(el).outlineWidth);
    assert.match(outline, /2px/);
    await shot(page, "1440-focus");
    await context.close();
  }

  // Reduced motion: Carbon's own transitions and animations are removed.
  {
    const { context, page } = await openApp(
      { width: 1440, height: 900 },
      { reducedMotion: "reduce" },
    );
    const duration = await page
      .getByRole("button", { name: "Add holding" })
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    assert.match(
      duration,
      /^(0|1e-05)s(, (0|1e-05)s)*$/,
      `reduced-motion transition was ${duration}`,
    );
    await context.close();
  }
  console.log(
    "PASS Carbon UI at 320/390/1440: validation, loading, stale, results, keyboard, reduced motion, local fonts, no external requests",
  );
} finally {
  await browser.close();
}
