import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// netlify.toml is flat enough to read the [[headers]] blocks without a TOML dependency.
const blocks = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8")
  .split("[[headers]]")
  .slice(1)
  .map((block) => ({
    path: /for = "([^"]+)"/.exec(block)?.[1],
    values: Object.fromEntries(
      [...block.matchAll(/^\s+([A-Za-z-]+) = "(.*)"$/gm)].map((m) => [m[1], m[2]]),
    ),
  }));
const site = blocks.find((block) => block.path === "/*").values;

test("site-wide isolation and a complete Permissions-Policy", () => {
  assert.equal(site["Cross-Origin-Opener-Policy"], "same-origin");
  assert.equal(site["Cross-Origin-Resource-Policy"], "same-origin");
  for (const feature of ["camera", "microphone", "geolocation", "payment", "usb", "serial"])
    assert.match(site["Permissions-Policy"], new RegExp(`${feature}=\\(\\)`));
});

test("the CSP allows no third-party origin", () => {
  assert.doesNotMatch(site["Content-Security-Policy"], /https?:|\*/);
});

test("theme-color matches the Gray 10 header", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /name="theme-color" content="#f4f4f4"/);
});
