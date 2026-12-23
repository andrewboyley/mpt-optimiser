import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { chromium } from "playwright";

// Runs the app the way `just dev` does, through `netlify dev`, on free ports so a running dev server is left alone.
const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
const port = await freePort();
const vitePort = await freePort();
const base = `http://localhost:${port}`;
let log = "";
const server = spawn(
  "npm",
  [
    "run",
    "dev:netlify",
    "--",
    "--offline",
    "--port",
    String(port),
    "--target-port",
    String(vitePort),
    "--command",
    `npm run dev -- --port ${vitePort} --strictPort`,
  ],
  { detached: true, stdio: ["ignore", "pipe", "pipe"] },
);
const exited = new Promise((resolve) => server.once("exit", resolve));
for (const stream of [server.stdout, server.stderr])
  stream.on("data", (chunk) => (log = (log + chunk).slice(-3000)));

let browser;
try {
  const deadline = Date.now() + 60_000;
  let ready = false;
  while (!ready) {
    assert(server.exitCode === null && Date.now() < deadline, `netlify dev did not start:\n${log}`);
    ready = await fetch(base).then(
      (response) => response.ok,
      () => false,
    );
    if (!ready) await new Promise((resolve) => setTimeout(resolve, 200));
  }

  const systemChromium = spawnSync("which", ["chromium"], { encoding: "utf8" }).stdout.trim();
  browser = await chromium.launch({
    ...(existsSync(chromium.executablePath())
      ? {}
      : { executablePath: systemChromium || undefined }),
  });
  const page = await browser.newPage();
  const problems = [];
  page.on(
    "console",
    (message) => ["error", "warning"].includes(message.type()) && problems.push(message.text()),
  );
  page.on("pageerror", (error) => problems.push(error.message));
  const response = await page.goto(base);
  assert(response.headers()["content-security-policy"], "netlify.toml headers must be served");
  await page.getByRole("button", { name: "Analyse portfolio" }).first().waitFor();
  assert.match(
    await page.evaluate(() => getComputedStyle(document.body).fontFamily),
    /IBM Plex Sans/,
    "styles must apply",
  );
  assert.deepEqual(problems, [], "the console must be clean");

  // A malformed symbol is refused before the function contacts Yahoo.
  const api = await fetch(`${base}/api/history?symbol=../NPN`);
  assert.equal(api.status, 400);
  assert.equal((await api.json()).error, "invalid_symbol");
  console.log("PASS dev smoke");
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    process.kill(-server.pid, "SIGTERM");
    await exited;
  }
}
