import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { assertAAA } from "./contrast.mjs";

// Needs the Vite server from docs/browser-testing.md.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179";
const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
const browser = await chromium.launch({
  headless: true,
  ...(existsSync(chromium.executablePath()) ? {} : { executablePath: systemChromium || undefined }),
});
try {
  const page = await browser.newPage();
  await page.goto(baseURL);
  await page.evaluate(() => {
    document.body.innerHTML = '<div id="app"></div>';
    return import("/tests/fixtures/boundary-harness.ts");
  });
  const alert = page.getByRole("alert");
  await alert.getByRole("heading", { name: "Something went wrong" }).waitFor();
  const button = alert.getByRole("button", { name: "Reload the page" });
  const box = await button.boundingBox();
  assert.ok(box.height >= 44 && box.width >= 44, "44px target");
  await assertAAA(page, "error boundary");
  console.log("PASS error boundary");
} finally {
  await browser.close();
}
