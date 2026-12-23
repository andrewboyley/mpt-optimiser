// Captures the real app (stubbed prices) into docs/demo/assets/screens/ for the README demo film:
// PNG crops at 2x plus boxes.json with each element's bounding box (CSS px, page coordinates).
// Needs a running Vite server: PLAYWRIGHT_BASE_URL=http://localhost:4340 node scripts/demo-capture.mjs
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { historyMeta } from "../tests/fixtures/history-meta.mjs";

// Weekdays up to the fixed clock day, so the prices are current and no stale-price prompt appears.
const syntheticSessionDates = [];
for (let t = Date.UTC(2023, 11, 1); t <= Date.UTC(2026, 11, 8); t += 86_400_000) {
  const day = new Date(t).getUTCDay();
  if (day >= 1 && day <= 5) syntheticSessionDates.push(new Date(t).toISOString().slice(0, 10));
}

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:4340";
const out = "docs/demo/assets/screens";
await mkdir(out, { recursive: true });
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});

// Plain, recognisable symbols; the order matches tests/fixtures/four-wallets.mjs so series phases (and
// the shape of the trades) stay the same.
const currencies = {
  "NPN.JO": "ZAR",
  "STX40.JO": "ZAR",
  "SBK.JO": "ZAR",
  "FSR.JO": "ZAR",
  "MTN.JO": "ZAR",
  "SOL.JO": "ZAR",
  "STXWDM.JO": "ZAR",
  "SYGWD.JO": "ZAR",
  "CPI.JO": "ZAR",
  AAPL: "USD",
  MSFT: "USD",
  NVDA: "USD",
  KO: "USD",
  "VOD.L": "GBP",
  "BP.L": "GBP",
};
const fees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };
const wallet = (name, currency, amount, holdings) => ({
  id: `wallet-${name}`,
  name,
  currency,
  amount,
  fees,
  holdings: holdings.map(([ticker, value]) => ({ ticker, value, currency })),
});
const record = {
  homeCurrency: "ZAR",
  wallets: [
    wallet("ZAR", "ZAR", 1200, [
      ["NPN.JO", 9000],
      ["STX40.JO", 1500],
      ["SBK.JO", 3000],
      ["FSR.JO", 2000],
      ["MTN.JO", 2500],
      ["SOL.JO", 800],
    ]),
    wallet("TFSA", "ZAR", 500, [
      ["STXWDM.JO", 2500],
      ["SYGWD.JO", 400],
      ["CPI.JO", 300],
    ]),
    wallet("USD", "USD", 300, [
      ["AAPL", 3000],
      ["MSFT", 200],
      ["NVDA", 100],
      ["KO", 2],
    ]),
    wallet("GBP", "GBP", 0, [
      ["VOD.L", 0],
      ["BP.L", 0],
    ]),
  ],
};

const json = (route, body) =>
  route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
await context.route("**/*", (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== new URL(baseURL).origin) return route.abort();
  if (url.pathname === "/api/search") return json(route, { results: [] });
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
  const n = Object.keys(currencies).indexOf(symbol) + 1;
  return json(route, {
    ...historyMeta(symbol, { currency: currencies[symbol] }),
    observations: syntheticSessionDates.map((date, i) => ({
      date,
      close:
        100 + i / 10 + 5 * Math.sin(i / (3 + n) + n * 1.7) + 2 * Math.cos(i / (11 - (n % 5)) + n),
    })),
  });
});
const page = await context.newPage();
await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
await page.addInitScript((value) => localStorage.setItem("portfolio", value), JSON.stringify(record));

const boxes = {};
const box = async (name, locator) => {
  const b = await locator.boundingBox();
  boxes[name] = { x: b.x, y: b.y + (await page.evaluate(() => scrollY)), w: b.width, h: b.height };
};
const shot = async (name, locator) => {
  await locator.screenshot({ path: `${out}/${name}.png` });
  await box(name, locator);
};
// The fixed header would cover the top of element screenshots.
const unfix = () => page.addStyleTag({ content: "header { position: static !important; }" });

try {
  await page.goto(baseURL);
  await page.getByRole("region", { name: "ZAR wallet", exact: true }).waitFor();
  await unfix();
  await page.waitForTimeout(500);

  // Before analysing.
  await page.screenshot({ path: `${out}/before-page.png`, fullPage: true });
  boxes["before-page"] = await page.evaluate(() => ({
    x: 0,
    y: 0,
    w: document.documentElement.scrollWidth,
    h: document.documentElement.scrollHeight,
  }));
  await shot("wallets-column", page.locator("section[aria-labelledby=wallets-heading]"));
  for (const name of ["ZAR wallet", "TFSA wallet (ZAR)", "USD wallet", "GBP wallet"]) {
    const slug = name.split(" ")[0].toLowerCase();
    await shot(`card-${slug}`, page.getByRole("region", { name, exact: true }));
  }
  const analyse = page.getByRole("button", { name: "Analyse portfolio" }).first();
  await shot("analyse-section", page.locator("section[aria-labelledby=analysis-heading]"));
  await box("analyse-button", analyse);
  await page.screenshot({ path: `${out}/before-viewport.png` });

  // After analysing.
  await analyse.click();
  const region = page.getByRole("region", { name: "Proposed trades" });
  await region.waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/after-page.png`, fullPage: true });
  boxes["after-page"] = await page.evaluate(() => ({
    x: 0,
    y: 0,
    w: document.documentElement.scrollWidth,
    h: document.documentElement.scrollHeight,
  }));
  await shot("trades-region", region);
  await shot(
    "trades-strip",
    region.getByRole("navigation", { name: "Wallets in proposed trades" }),
  );
  for (const [slug, name] of [
    ["zar", "ZAR wallet"],
    ["tfsa", "TFSA wallet (ZAR)"],
    ["usd", "USD wallet"],
    ["gbp", "GBP wallet"],
  ]) {
    const section = region.getByRole("region", { name, exact: true });
    await shot(`trades-${slug}`, section);
    const table = section.getByRole("table");
    if (await table.count()) {
      await shot(`trades-${slug}-table`, table.first());
      const rows = table.first().locator("tbody tr");
      for (let i = 0; i < (await rows.count()); i++) await box(`trades-${slug}-row-${i}`, rows.nth(i));
    }
  }
  await page.screenshot({ path: `${out}/after-viewport.png` });
  await writeFile(`${out}/boxes.json`, JSON.stringify(boxes, null, 2));
  console.log(Object.keys(boxes).join("\n"));
} finally {
  await browser.close();
}
