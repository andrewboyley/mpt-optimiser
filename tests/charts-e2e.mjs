import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { assertAAA } from "./contrast.mjs";
import { chromium } from "playwright";
import { realisticSeries } from "./fixtures/realistic-prices.mjs";
import { savedRecord } from "./fixtures/portfolio-record.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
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

// DDD moves almost exactly like AAA, so that pair is a near duplicate.
const phases = { AAA: 0, BBB: 1.7, CCC: 3.1, DDD: 0.1, EEE: 4.4, FFF: 5.2 };
const drift = { AAA: 0.1, BBB: 0.02, CCC: 0.06, DDD: 0.1, EEE: -0.01, FFF: 0.04 };
const swing = { AAA: 3, BBB: 9, CCC: 5, DDD: 3, EEE: 12, FFF: 2 };
const realistic = realisticSeries(syntheticSessionDates);
async function openApp(viewport, holdings, kind = "sine") {
  const context = await browser.newContext({ viewport });
  const external = [];
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL) {
      external.push(url.href);
      return route.abort();
    }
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
            kind === "walk"
              ? realistic[symbol][index]
              : 100 +
                index * (drift[symbol] ?? 0.05) +
                (swing[symbol] ?? 3) * Math.sin(index / 7 + (phases[symbol] ?? 0)),
        })),
      }),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.addInitScript(
    (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
    JSON.stringify(savedRecord(holdings)),
  );
  await page.goto(baseURL);
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Allow stale history for this analysis" }).click();
  await page
    .getByRole("button", { name: "Target weights" })
    .waitFor({ timeout: 8000 })
    .catch(async (e) => {
      console.log(await page.locator("main").innerText());
      throw e;
    });
  return { context, page, external };
}

const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const sineHoldings = [
  { ticker: "AAA", value: 1000 },
  { ticker: "BBB", value: 100 },
  { ticker: "CCC", value: 100 },
  { ticker: "DDD", value: 300 },
  { ticker: "EEE", value: 200 },
];
const walkHoldings = ["AAA", "BBB", "CCC", "DDD", "EEE", "FFF"].map((ticker, i) => ({
  ticker,
  value: [900, 150, 300, 200, 250, 100][i],
}));
const holdings = sineHoldings;
const tab = (page, name) => ({
  click: () => page.getByLabel("Chart", { exact: true }).selectOption({ label: name }),
});

try {
  for (const [kind, width, height] of [
    ["sine", 320, 700],
    ["sine", 390, 844],
    ["sine", 1440, 900],
    ["walk", 320, 700],
    ["walk", 390, 844],
    ["walk", 1440, 900],
  ]) {
    const holdings = kind === "walk" ? walkHoldings : sineHoldings;
    const count = holdings.length;
    const prefix = `${kind}-${width}`;
    const { context, page, external } = await openApp({ width, height }, holdings, kind);
    // Target weights: a paired-bar chart with the table kept as hidden text.
    await page.getByRole("button", { name: "Target weights", exact: true }).click();
    const moves = page.getByRole("group", { name: /^Current and target weight by holding/ });
    await moves.waitFor();
    const moveRows = moves.getByRole("img", {
      name: /^[A-Z]{3}: now [\d.]+%, target [\d.]+%, (increase|decrease) [\d.]+ points$|no change$/,
    });
    assert.equal(await moveRows.count(), count, "a row per holding");
    const targets = await moves
      .locator("[data-row]")
      .evaluateAll((n) =>
        n.map((e) => parseFloat(e.getAttribute("aria-label").match(/target ([\d.]+)%/)[1])),
      );
    assert.deepEqual(
      targets,
      [...targets].sort((a, b) => b - a),
      "sorted by target descending",
    );
    assert.equal(await moves.locator("text.bar-label").count(), count * 2, "% on every bar");
    assert.equal(await page.locator(".weight-moves table").count(), 1, "text alternative table");
    assert.equal(
      await page.locator(".weight-moves table tbody tr").count(),
      count + 1,
      "a row per holding plus cash",
    );
    assert.equal(
      await page.locator(".bx--accordion__content:has(.weight-moves) .bx--data-table").count(),
      0,
      "no visible weights table",
    );
    await moveRows.nth(0).focus();
    await page.keyboard.press("ArrowDown");
    assert.match(await page.locator(".weight-moves .readout").innerText(), /^[A-Z]{3}: now/);
    await assertAAA(page, `${prefix} target-weights`);
    if (shots)
      await page.screenshot({ path: `${shots}/${prefix}-target-weights.png`, fullPage: true });
    await page.getByRole("button", { name: "Target weights", exact: true }).click();

    const item = page.getByRole("button", { name: "Charts", exact: true });
    assert.equal(await item.getAttribute("aria-expanded"), "false", "Charts starts collapsed");
    await item.click();
    const main = page.locator("main");
    const panel = main.locator(".charts");

    // Prices: one dashed-or-solid line per ticker, window dates on the axis, text alternative.
    const prices = panel.getByRole("group", {
      name: /^Price history of each holding, rebased to 100/,
    });
    await prices.waitFor();
    assert.equal(
      await prices.locator("path[stroke-width='2']").count(),
      count,
      "a line per holding",
    );
    const dashes = new Set(
      await prices
        .locator("path[stroke-width='2']")
        .evaluateAll((n) =>
          n.map((e) => e.getAttribute("stroke") + e.getAttribute("stroke-dasharray")),
        ),
    );
    assert.equal(dashes.size, count, "colour and dash pairs are unique");
    assert.match(
      await panel.innerText(),
      /Each price starts at 100 on \d{4}-\d\d-\d\d\. Past data in the analysis window only\./,
    );
    assert.match(await prices.locator("svg").first().innerHTML(), /\d{4}-\d\d-\d\d/);
    const alt = panel.getByRole("table", { name: /Price history .* one row per month/ });
    assert.ok((await alt.locator("tbody tr").count()) > 10, "monthly text alternative");
    const first = await panel.locator(".legend .num").first().innerText();
    await prices.focus();
    await page.keyboard.press("Home");
    assert.equal(
      await panel.locator(".legend .num").first().innerText(),
      "100.0",
      "readout at window start is 100",
    );
    await page.keyboard.press("End");
    assert.notEqual(await panel.locator(".legend .num").first().innerText(), "100.0");
    assert.equal(
      first,
      await panel
        .locator(".legend .num")
        .first()
        .innerText()
        .then((t) => (t === "100.0" ? first : t)),
    );
    await assertAAA(page, `${prefix} prices`);
    if (shots) await page.screenshot({ path: `${shots}/${prefix}-prices.png`, fullPage: true });

    assert.deepEqual(
      await page.getByLabel("Chart", { exact: true }).locator("option").allInnerTexts(),
      ["Prices", "Volatility", "Correlation", "Risk share"],
      "weights now live in Target weights",
    );

    // Volatility: current and target lines.
    await tab(page, "Volatility").click();
    const vol = panel.getByRole("group", { name: /^Rolling 60-session annualised volatility/ });
    await vol.waitFor();
    assert.equal(await vol.locator("path[stroke-width='2']").count(), 2);
    assert.match(await panel.innerText(), /would have been this high in this\s+window/);
    assert.doesNotMatch(await panel.innerText(), /forecast|expected return/i);
    await assertAAA(page, `${prefix} volatility`);
    if (shots) await page.screenshot({ path: `${shots}/${prefix}-volatility.png`, fullPage: true });

    // Correlation: values in cells, duplicate outlined, dendrogram.
    await tab(page, "Correlation").click();
    const corr = panel.getByRole("group", { name: /^Correlation of daily returns/ });
    await corr.waitFor();
    assert.equal(await corr.locator("text.val").count(), count * count, "a value in every cell");
    if (kind === "sine")
      assert.equal(await corr.locator("rect.dup").count(), 2, "near duplicate outlined both ways");
    const treeShown = width >= 520;
    assert.equal(await corr.locator("path.link").count(), treeShown ? count - 1 : 0, "dendrogram");
    if (treeShown) {
      const lines = await corr
        .locator("path.link")
        .evaluateAll((n) => n.map((e) => parseFloat(getComputedStyle(e).strokeWidth)));
      assert.ok(Math.min(...lines) >= 1.5, "dendrogram lines are at least 1.5px");
      assert.ok(await corr.getByText("Distance").isVisible(), "dendrogram has a distance axis");
      assert.ok(
        (await corr
          .locator("path.link")
          .first()
          .evaluate((e) => e.ownerSVGElement.getBoundingClientRect().width)) >= 96,
      );
    } else {
      assert.match(await panel.innerText(), /grouping tree is hidden at this width/);
      assert.ok(
        (await panel
          .getByRole("list", { name: "Highest correlations" })
          .getByRole("listitem")
          .count()) >= 3,
      );
    }
    // Diverging scale: a negative cell differs from a zero-ish cell, and the legend is present.
    const fills = await corr
      .locator("rect.cell")
      .evaluateAll((n) => n.map((e) => e.getAttribute("fill")));
    const values = await corr
      .locator("text.val")
      .evaluateAll((n) => n.map((e) => e.textContent.trim()));
    const parse = (t) => parseFloat(t.replace("\u2212", "-"));
    const neg = values.findIndex((t) => parse(t) < -0.05 && parse(t) > -0.95);
    assert.ok(neg >= 0, "the data has a negative correlation");
    const nearZero = values.reduce(
      (best, t, i) =>
        Math.abs(parse(t)) < Math.abs(parse(values[best])) && i % (count + 1) ? i : best,
      1,
    );
    assert.notEqual(
      fills[neg],
      fills[nearZero],
      "negative cell fill differs from a near-zero cell",
    );
    assert.notEqual(fills[neg], "#ffffff", "negative cells are coloured");
    assert.ok(
      (await corr.locator("rect[fill^='url(#hatch']").count()) > 0,
      "negative cells are hatched",
    );
    await corr.locator("xpath=..").locator(".legend").waitFor();
    assert.match(
      await corr.locator("xpath=..").locator(".legend").innerText(),
      /\u22121\s+0\s+\+1/,
    );
    await corr.focus();
    await page.keyboard.press("ArrowRight");
    assert.match(await panel.locator(".readout").innerText(), /correlation -?\d\.\d\d$/);
    await assertAAA(page, `${prefix} correlation`);
    if (shots)
      await page.screenshot({ path: `${shots}/${prefix}-correlation.png`, fullPage: true });

    // Risk share against weight, with the existing Risk table still present as text.
    await tab(page, "Risk share").click();
    const share = panel.getByRole("group", {
      name: /^Target weight and share of historical variance/,
    });
    await share.waitFor();
    assert.equal(await share.getByRole("img").count(), count);
    await assertAAA(page, `${prefix} risk-share`);
    if (shots) await page.screenshot({ path: `${shots}/${prefix}-risk-share.png`, fullPage: true });
    await main.getByRole("button", { name: "Risk", exact: true }).click();
    await main.getByRole("table", { name: /^Target weight and share of historical/ }).waitFor();

    // Axis text stays readable.
    const small = await panel
      .locator("text")
      .evaluateAll(
        (n) =>
          n.filter(
            (e) =>
              e.getBoundingClientRect().height &&
              parseFloat(getComputedStyle(e).fontSize) *
                (e.ownerSVGElement.getBoundingClientRect().width /
                  e.ownerSVGElement.viewBox.baseVal.width) <
                12,
          ).length,
      );
    assert.equal(small, 0, "svg text is at least 12px effective");
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll("main *")]
        .filter(
          (e) =>
            e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5 &&
            !e.closest(".bx--data-table-content"),
        )
        .slice(0, 4)
        .map(
          (e) =>
            `${e.tagName}.${e.getAttribute("class")} ${Math.round(e.getBoundingClientRect().right)}`,
        ),
    );
    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px: ${wide}`);
    assert.deepEqual(external, [], "no external requests");
    await context.close();
  }

  // More than 12 holdings are not tested end to end; the unit-level rule is the ranked list.
  // Two holdings: the charts still render.
  {
    const { context, page } = await openApp({ width: 390, height: 844 }, holdings.slice(0, 2));
    await page.getByRole("button", { name: "Charts", exact: true }).click();
    await tab(page, "Correlation").click();
    await page.getByRole("group", { name: /^Correlation of daily returns/ }).waitFor();
    await context.close();
  }
  console.log(
    "PASS charts at 320/390/1440: target-weights, price, volatility, correlation and risk-share charts with series counts, names, text alternatives, keyboard readouts, no overflow and no external requests",
  );
} finally {
  await browser.close();
}
