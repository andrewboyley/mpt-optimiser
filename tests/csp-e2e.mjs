import assert from "node:assert/strict";
import { existsSync, readFileSync, mkdtempSync, createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { build, createServer as createViteServer } from "vite";
import { chromium } from "playwright";
import { savedRecord } from "./fixtures/portfolio-record.mjs";
import { historyMeta } from "./fixtures/history-meta.mjs";
import { syntheticSessionDates } from "./fixtures/synthetic-session-dates.mjs";

// Serves a production build under the exact CSP from netlify.toml and fails on any violation.
const csp = /Content-Security-Policy = "([^"]+)"/.exec(readFileSync("netlify.toml", "utf8"))[1];
const outDir = mkdtempSync(join(tmpdir(), "csp-"));
await build({ logLevel: "silent", build: { outDir, emptyOutDir: true } });
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
};
const server = createServer((req, res) => {
  let file = join(outDir, new URL(req.url, "http://x").pathname);
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(outDir, "index.html");
  res.writeHead(200, {
    "content-type": types[extname(file)] ?? "application/octet-stream",
    "content-security-policy": csp,
  });
  createReadStream(file).pipe(res);
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
// `just dev` runs Vite behind `netlify dev`, which sends the same headers; Vite injects CSS as <style> tags there.
const dev = await createViteServer({
  logLevel: "silent",
  server: { port: 0, host: "127.0.0.1", headers: { "content-security-policy": csp } },
});
await dev.listen();
const devBase = `http://127.0.0.1:${dev.httpServer.address().port}`;
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
try {
  assert.doesNotMatch(
    /script-src [^;]*/.exec(csp)[0],
    /unsafe-inline|unsafe-eval/,
    "CSP must not allow inline scripts",
  );
  const devPage = await browser.newPage();
  await devPage.goto(devBase);
  await devPage.getByRole("button", { name: "Analyse portfolio" }).first().waitFor();
  assert.match(
    await devPage.evaluate(() => getComputedStyle(document.body).fontFamily),
    /IBM Plex Sans/,
    "dev server styles must apply under the CSP",
  );
  await devPage.close();
  const context = await browser.newContext();
  const violations = [];
  await context.route("**/api/history*", (route) => {
    const symbol = new URL(route.request().url()).searchParams.get("symbol");
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ...historyMeta(symbol),
        observations: syntheticSessionDates.map((date, i) => ({
          date,
          close: 100 + i / 10 + 3 * Math.sin(i / 7 + (symbol === "AAA" ? 0 : 2)),
        })),
      }),
    });
  });
  const page = await context.newPage();
  page.on(
    "console",
    (m) => /Content Security Policy|Refused to/.test(m.text()) && violations.push(m.text()),
  );
  await page.clock.install({ time: new Date("2026-12-08T10:00:00Z") });
  await page.addInitScript(
    (record) => localStorage.setItem("portfolio", record),
    JSON.stringify(
      savedRecord([
        { ticker: "AAA", value: 1000 },
        { ticker: "BBB", value: 10 },
      ]),
    ),
  );
  await page.goto(base);
  await page.getByRole("button", { name: "Analyse portfolio" }).click();
  await page.getByRole("button", { name: "Use old prices anyway" }).click();
  await page.getByRole("heading", { name: /Proposed trades/ }).waitFor();
  await page.getByRole("button", { name: "Charts" }).click();
  await page.getByRole("link", { name: "Help" }).first().click();
  await page.getByRole("heading", { name: "Help", exact: true }).waitFor();
  assert.deepEqual(violations, []);
  console.log("PASS CSP");
} finally {
  await browser.close();
  server.close();
  await dev.close();
}
