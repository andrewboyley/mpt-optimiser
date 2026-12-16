import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

// Needs the Vite server from docs/browser-testing.md.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const saved = JSON.stringify({ holdings: [{ ticker: "SAVED", value: 1234 }], cashToInvest: 0 });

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
    await page.getByLabel("Ticker").fill("TYPED");
    await page.getByRole("link", { name: "Help", exact: true }).click();

    const h1 = page.getByRole("heading", { level: 1 });
    await h1.waitFor();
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

    const svgs = page.locator("main svg[role=img]");
    assert.ok((await svgs.count()) >= 6);
    for (const svg of await svgs.all()) {
      const name = await svg.evaluate((el) => {
        const ids = el.getAttribute("aria-labelledby")?.split(" ") ?? [];
        return ids.map((id) => document.getElementById(id)?.textContent?.trim()).join(" ");
      });
      assert.ok(name.length > 20, `SVG has an accessible name and description: ${name}`);
    }

    // The slider drives the displayed risk removed.
    const removed = page.locator("#help-risk-removed");
    const slider = page.getByLabel(/Correlation between A and B/);
    await slider.fill("-0.8");
    const low = parseFloat(await removed.innerText());
    await slider.fill("0.9");
    const high = parseFloat(await removed.innerText());
    assert.ok(low > high, `risk removed ${low} at -0.8 exceeds ${high} at 0.9`);
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await slider.inputValue(), "0.8");

    // The toggle regroups the heatmap.
    const heat = page.locator("svg[aria-labelledby~=help-heat-title]");
    const texts = (svg) => svg.locator("text.strong").allTextContents();
    const labels = () => texts(heat).then((t) => t.filter((_, i) => i % 2 === 0));
    const entered = await labels();
    await page.getByRole("tab", { name: "Grouped order" }).click();
    const grouped = await labels();
    assert.notDeepEqual(grouped, entered);
    assert.deepEqual(grouped, await texts(page.locator("svg[aria-labelledby~=help-tree-title]")));

    assert.ok((await overflow(page)) <= 0, `no horizontal overflow at ${width}px`);
    assert.deepEqual(external, []);

    await page.getByRole("link", { name: "Back to portfolio" }).click();
    await page.getByRole("heading", { name: /Rebalance a/ }).waitFor();
    assert.equal(await page.title(), "MPT Optimiser");
    assert.equal(await page.getByLabel("Ticker").inputValue(), "TYPED");
    await page.getByRole("cell", { name: "SAVED", exact: true }).waitFor();

    await page.goBack();
    await page.getByRole("heading", { name: "Help", level: 1 }).waitFor();
    await page.goBack();
    await page.getByRole("heading", { name: /Rebalance a/ }).waitFor();
    assert.ok((await overflow(page)) <= 0, `workspace overflow at ${width}px`);
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("help e2e passed");
