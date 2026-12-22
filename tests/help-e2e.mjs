import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";
import { hrpDetails } from "../src/hrp.ts";
import { exampleReturns } from "../src/help-example.ts";

// Needs the Vite server from docs/browser-testing.md.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const saved = JSON.stringify({
  holdings: [{ ticker: "SAVED", value: 1234, currency: "ZAR" }],
  wallets: [{ currency: "ZAR", amount: 0 }],
  fees: {},
});
const realOrder = hrpDetails(exampleReturns()).order;

// Key phrases each graphic must name or describe, in page order.
const graphics = [
  [/Risk and return of mixing two assets/, /lowest-risk mix|Mixing does not help/],
  [/Correlation heatmap/, /order entered|grouped order/],
  [/Cluster tree/, /join/],
  [/halving the ordered tickers/, /Final weights/],
  [/Current and target weight/, /buy|sell/],
  [/How sales fund the buys/, /Sales in/],
];

try {
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [1440, 900],
  ]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const external = [];
    await context.route("**/*", (route) => {
      if (new URL(route.request().url()).origin === baseURL) return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    await page.addInitScript(
      (record) => localStorage.getItem("portfolio") || localStorage.setItem("portfolio", record),
      saved,
    );
    await page.goto(baseURL);
    await page.getByLabel("Symbol").fill("TYPED");
    const workspaceScroll = await page.evaluate(() => {
      document.body.style.minHeight = "3000px";
      window.scrollTo(0, 120);
      return window.scrollY;
    });
    await page.getByRole("link", { name: "Help", exact: true }).click();

    await page.getByRole("heading", { level: 1 }).waitFor();
    assert.equal(await page.getByRole("heading", { level: 1 }).count(), 1);
    await page.waitForFunction(() => document.activeElement?.tagName === "H1");
    assert.equal(await page.title(), "Help - MPT Optimiser");
    assert.ok(page.url().endsWith("#/help"));
    assert.deepEqual(await page.getByRole("heading", { level: 2 }).allInnerTexts(), [
      "Why spread your money",
      "Grouping by how assets move",
      "The tree",
      "How weight is split",
      "From weights to trades",
    ]);

    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.equal(ring, "none", "programmatic heading focus draws no ring");
    const edge = await page
      .getByRole("heading", { level: 1 })
      .evaluate((h) => h.getBoundingClientRect().left);
    if (width < 672) assert.equal(edge, 16, "Help page margin is 16px");
    if (width === 1440) {
      const [a, b] = await page
        .locator(".help-grid > .bx--tile:not(.help-wide)")
        .evaluateAll((tiles) => tiles.map((t) => Math.round(t.getBoundingClientRect().height)));
      assert.equal(a, b, "paired Help tiles have equal height");
    }

    // Next steps strip and the not-advice line.
    const steps = await page
      .getByRole("list", { name: "How to use the app" })
      .getByRole("listitem")
      .allInnerTexts();
    assert.deepEqual(
      steps.map((s) => s.replace(/^\d\s*/, "")),
      [
        "Set up wallets with holdings and cash",
        "Analyse",
        "Review trades",
        "Place orders yourself at your broker",
      ],
    );
    await page.getByText("Example only. Not a recommendation.", { exact: true }).waitFor();
    assert.equal(await page.getByText("See this with your portfolio").count(), 0);

    // Workspace is unreachable while Help shows.
    assert.equal(await page.locator(".workspace").isVisible(), false);
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement?.closest(".workspace"));
      assert.equal(inside, false, "Tab never lands in the hidden workspace");
    }

    // Every graphic has the expected name and description.
    const svgs = page.locator(".help-page svg[role=img]");
    assert.equal(await svgs.count(), graphics.length);
    for (const [i, [nameRe, descRe]] of graphics.entries()) {
      const { name, desc } = await svgs.nth(i).evaluate((el) => {
        const text = (id) => document.getElementById(id)?.textContent?.trim() ?? "";
        const [title, description] = el.getAttribute("aria-labelledby").split(" ");
        return { name: text(title), desc: text(description) };
      });
      assert.match(name, nameRe);
      assert.match(desc, descRe);
    }

    // No SVG label runs past its own SVG.
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll("main svg[role=img]")].flatMap((svg) => {
        const box = svg.getBoundingClientRect();
        return [...svg.querySelectorAll("text")]
          .filter((t) => t.getBoundingClientRect().right > box.right + 0.5)
          .map((t) => t.textContent.trim());
      }),
    );
    assert.deepEqual(clipped, [], `no clipped SVG text at ${width}px`);

    // Rendered SVG text is at least 12px.
    const smallest = await page.evaluate(() =>
      Math.min(
        ...[...document.querySelectorAll("main svg[role=img] text")].map((t) => {
          const scale =
            t.ownerSVGElement.getBoundingClientRect().width /
            t.ownerSVGElement.viewBox.baseVal.width;
          return parseFloat(getComputedStyle(t).fontSize) * scale;
        }),
      ),
    );
    assert.ok(smallest >= 11.99, `smallest SVG text is ${smallest.toFixed(2)}px at ${width}px`);

    await assertAAA(page, `Help ${width}px`);

    // Slider endpoints: -1 removes the most and mixes; 1 says mixing does not help.
    const removed = page.locator("#help-risk-removed");
    const slider = page.getByLabel(/Correlation between A and B/);
    await slider.fill("-1");
    assert.equal(await page.locator("#help-best-mix").innerText(), "44% A, 56% B");
    assert.equal(await removed.innerText(), "17.8 points");
    await slider.fill("0.2");
    const mid = parseFloat(await removed.innerText());
    assert.ok(mid > 0 && mid < 17.8);
    assert.match(
      await slider.getAttribute("aria-valuetext"),
      /correlation 0\.2: lowest-risk mix \d+% A/,
    );
    await slider.fill("0.8");
    assert.equal(await removed.innerText(), "None");
    assert.equal(await page.locator("#help-best-mix").innerText(), "0% A, 100% B");
    await slider.fill("1");
    assert.equal(await removed.innerText(), "None");
    await page.locator("#help-no-help").waitFor();
    await slider.fill("0.2");
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await slider.inputValue(), "0.1");

    // The order switch announces its state and matches the real HRP order.
    const heat = page.locator("svg[aria-labelledby~=help-heat-title]");
    const axis = () =>
      heat
        .locator("text.strong")
        .allTextContents()
        .then((t) => t.filter((_, i) => i % 2 === 0));
    const entered = await axis();
    assert.notDeepEqual(entered, realOrder);
    await page.getByRole("radio", { name: "Grouped order" }).check({ force: true });
    assert.equal(await page.getByRole("radio", { name: "Grouped order" }).isChecked(), true);
    assert.deepEqual(await axis(), realOrder);
    const tree = page.locator("svg[aria-labelledby~=help-tree-title]");
    assert.deepEqual(await tree.locator("text.strong").allTextContents(), realOrder);
    const table = page.getByRole("table", {
      name: /Correlation between the example tickers, grouped order/,
    });
    assert.equal(await table.locator("tbody tr").count(), 5);
    assert.deepEqual(await table.locator("tbody th").allTextContents(), realOrder);

    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    assert.deepEqual(external, []);

    // Back to portfolio restores the workspace, scroll position, and focus.
    await page.getByRole("link", { name: "Back to portfolio" }).first().click();
    await page.getByRole("heading", { name: /Rebalance a/ }).waitFor();
    assert.match(await page.title(), /^MPT Optimiser: /);
    assert.equal(await page.getByLabel("Symbol").inputValue(), "TYPED");
    await page.getByRole("cell", { name: "SAVED", exact: true }).waitFor();
    assert.ok(Math.abs((await page.evaluate(() => window.scrollY)) - workspaceScroll) <= 2);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "help-link");

    await page.goBack();
    await page.getByRole("heading", { name: "Help", level: 1 }).waitFor();
    await page.goBack();
    await page.getByRole("heading", { name: /Rebalance a/ }).waitFor();
    assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), "BODY");
    assert.ok((await overflow(page)) <= 0, `workspace overflow at ${width}px`);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("help e2e passed");
