import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import {
  cp,
  mkdtemp,
  readFile,
  readdir,
  rm,
  mkdir,
  copyFile,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const live = process.argv.includes("--live");
const sandbox = await mkdtemp(join(tmpdir(), "rebalance-browser-"));
const profile = join(sandbox, "chromium-profile");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stop = async (child) => {
  if (!child || child.exitCode !== null) return;
  process.kill(-child.pid, "SIGTERM");
  await new Promise((resolve) => child.once("exit", resolve));
};

let netlify;
let browser;
let netlifyLogBuffer = "";
let netlifyLogLines = [];
let hmrUpdates = 0;
const captureNetlifyLogs = (chunk) => {
  const lines = (netlifyLogBuffer + chunk.toString()).split(/\r?\n/);
  netlifyLogBuffer = lines.pop().slice(-500);
  for (const line of lines) {
    if (/hmr update/i.test(line)) hmrUpdates++;
    else if (/error|handler|loaded function|response with status 5|failed/i.test(line)) {
      netlifyLogLines.push(line.slice(-500));
      netlifyLogLines = netlifyLogLines.slice(-12);
    }
  }
};
const netlifyDiagnostics = () =>
  `HMR updates: ${hmrUpdates}; Netlify errors: ${netlifyLogLines.join(" | ")}`;
try {
  const sandboxEntries = ["src", "tests", "netlify", "vite"];
  await Promise.all(
    sandboxEntries.map((entry) => cp(join(root, entry), join(sandbox, entry), { recursive: true })),
  );
  await Promise.all(
    ["index.html", "package.json", "svelte.config.js", "tsconfig.json", "vite.config.ts"].map(
      (entry) => copyFile(join(root, entry), join(sandbox, entry)),
    ),
  );
  // The harness page uses inline scripts and a frame; the production CSP headers would block it.
  const config = await readFile(join(root, "netlify.toml"), "utf8");
  await writeFile(join(sandbox, "netlify.toml"), config.slice(0, config.indexOf("[[headers]]")));
  await mkdir(join(sandbox, "node_modules"));
  await Promise.all(
    (await readdir(join(root, "node_modules")))
      .filter((entry) => ![".cache", ".package-lock.json", ".vite"].includes(entry))
      .map((entry) =>
        symlink(join(root, "node_modules", entry), join(sandbox, "node_modules", entry)),
      ),
  );
  execFileSync("npm", ["run", "build"], { cwd: sandbox, stdio: "ignore" });
  await mkdir(join(sandbox, "dist/tests"), { recursive: true });
  await copyFile(
    join(sandbox, "tests/rebalance-browser.html"),
    join(sandbox, "dist/tests/rebalance-browser.html"),
  );
  const startNetlify = async (functions) => {
    netlify = spawn(
      "netlify",
      [
        "dev",
        "--offline",
        "--no-open",
        "--framework",
        "vite",
        ...(functions ? ["--functions", functions] : []),
        "--command",
        "npm exec -- vite preview --host 127.0.0.1 --port 4400 --strictPort",
        "--target-port",
        "4400",
        "--port",
        "4399",
      ],
      { cwd: sandbox, detached: true, stdio: ["ignore", "pipe", "pipe"] },
    );

    netlify.stdout.on("data", captureNetlifyLogs);
    netlify.stderr.on("data", captureNetlifyLogs);
    for (let i = 0; i < 150; i++) {
      try {
        if ((await fetch("http://127.0.0.1:4399/")).ok) return;
      } catch {}
      if (netlify.exitCode !== null) break;
      await wait(100);
    }
    throw Error(`Local Netlify test server did not start; ${netlifyDiagnostics()}`);
  };
  await startNetlify();
  if (live) {
    const { verifyLiveRebalance } = await import("./live-rebalance.mjs");
    await verifyLiveRebalance("http://127.0.0.1:4399/", profile);
  } else {
    const response = await fetch("http://127.0.0.1:4399/api/history?symbol=../NPN");
    assert.equal(response.status, 400, `Production history route: ${netlifyDiagnostics()}`);
    assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.equal((await response.json()).error, "invalid_symbol");
    await stop(netlify);
    await rm(join(sandbox, ".netlify"), { recursive: true, force: true });
    await startNetlify("tests/fixtures/netlify-functions");
    await verifyFixtureBrowser();
  }
} finally {
  browser?.kill();
  await stop(netlify);
  await rm(sandbox, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

async function verifyFixtureBrowser() {
  browser = spawn(
    "chromium",
    [
      "--headless",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try {
      port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    } catch {
      await wait(100);
    }
  }
  assert(port, "Chromium did not start");
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    page = pages.find((item) => item.type === "page");
    if (!page) await wait(100);
  }
  assert(page, "rebalance browser test page did not open");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let id = 0;
  const networkEvents = [];
  const relevantRequests = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const { method, params } = message;
    if (method === "Network.requestWillBeSent") {
      const url = params.request.url;
      if (url.includes("/api/history?")) relevantRequests.set(params.requestId, url);
      return;
    }
    const url = relevantRequests.get(params?.requestId);
    if (!url) return;
    if (method === "Network.responseReceived" && params.response.status >= 400) {
      networkEvents.push(`${params.response.status} ${url.slice(0, 220)}`);
    } else if (method === "Network.loadingFailed") {
      networkEvents.push(`${params.errorText} ${url.slice(0, 220)}`);
    }
    if (method === "Network.responseReceived" || method === "Network.loadingFailed") {
      relevantRequests.delete(params.requestId);
      if (networkEvents.length > 12) networkEvents.shift();
    }
  });
  const command = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const request = ++id;
      const listener = (event) => {
        const response = JSON.parse(event.data);
        if (response.id !== request) return;
        socket.removeEventListener("message", listener);
        if (response.error) reject(Error(response.error.message));
        else resolve(response.result);
      };
      socket.addEventListener("message", listener);
      socket.send(JSON.stringify({ id: request, method, params }));
    });
  const evaluate = async (expression) =>
    (
      await command("Runtime.evaluate", {
        expression,
        returnByValue: true,
      })
    ).result?.value;

  await command("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command("Network.enable");
  await command("Network.setCacheDisabled", { cacheDisabled: true });
  await command("Page.navigate", { url: "http://127.0.0.1:4399/tests/rebalance-browser.html" });
  let readyForKeyboard = false;
  for (let i = 0; i < 600 && !readyForKeyboard; i++) {
    readyForKeyboard = await evaluate("window.__keyboardProbeReady === true");
    if (!readyForKeyboard) await wait(100);
  }
  assert(
    readyForKeyboard,
    `browser workflow timed out: ${await evaluate("document.querySelector('#result')?.textContent")}; ${netlifyDiagnostics()}; relevant network failures: ${JSON.stringify(networkEvents)}`,
  );
  const focused = await evaluate(`(() => {
    const buttons = [...document.querySelector('iframe').contentDocument.querySelectorAll('button')];
    const analyse = buttons.find(button => button.textContent.trim() === 'Analyse portfolio' && button.offsetParent);
    analyse.focus();
    return document.activeElement.contentDocument.activeElement === analyse;
  })()`);
  assert(focused, "analysis control should receive keyboard focus");
  await command("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Tab",
    code: "Tab",
    windowsVirtualKeyCode: 9,
  });
  await command("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Tab",
    code: "Tab",
    windowsVirtualKeyCode: 9,
  });
  const nextControl = await evaluate(
    `document.querySelector('iframe').contentDocument.activeElement.textContent.trim()`,
  );
  // At 390px the visible Analyse button is the phone bar, which follows the page content.
  assert(
    nextControl === "Andrew Boyley",
    `Tab should move to the next action; got "${nextControl}"`,
  );
  await evaluate("window.dispatchEvent(new Event('continue-rebalance-test'))");

  let result = "RUNNING";
  for (let i = 0; i < 100 && result === "RUNNING"; i++) {
    result = await evaluate("document.querySelector('#result')?.textContent || 'RUNNING'");
    if (result === "RUNNING") await wait(100);
  }
  assert(
    result.startsWith("PASS"),
    `${result}; relevant network failures: ${JSON.stringify(networkEvents)}; ${netlifyDiagnostics()}`,
  );
  assert.equal(hmrUpdates, 0, "static preview must not emit HMR updates");
  console.log(
    result +
      `; keyboard Tab verified at 390px; ${hmrUpdates} HMR updates; production route rejected malformed ticker input without upstream access`,
  );
  socket.close();
}
