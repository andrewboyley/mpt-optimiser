import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Needs a running Vite server (npm run test:browser starts one); this runner uses an isolated browser profile.
const profile = await mkdtemp(join(tmpdir(), "portfolio-browser-"));
const browser = spawn(
  "chromium",
  [
    "--headless",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    `${process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:4179"}/tests/portfolio-browser.html`,
  ],
  { stdio: "ignore" },
);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const timeout = (promise, ms, label) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try {
      port = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    } catch {
      await wait(100);
    }
  }
  if (!port) throw Error("Chromium did not start");
  let pages;
  for (let i = 0; i < 100; i++) {
    pages = await timeout(
      fetch(`http://127.0.0.1:${port}/json`).then((response) => response.json()),
      2000,
      "DevTools page discovery",
    );
    if (pages.some((page) => page.url.includes("portfolio-browser.html"))) break;
    await wait(100);
  }
  const page = pages.find((page) => page.url.includes("portfolio-browser.html"));
  if (!page) throw Error("Browser test page did not open");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await timeout(
    new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = reject;
    }),
    5000,
    "DevTools WebSocket connection",
  );
  let id = 0;
  const pending = new Map();
  let resetDialogs = 0;
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.method === "Page.javascriptDialogOpening") {
      // The workflow declines three reset prompts and accepts the final reset.
      const accept =
        message.params.message.startsWith("Earlier ZAR and TFSA") && ++resetDialogs === 4;
      socket.send(
        JSON.stringify({
          id: ++id,
          method: "Page.handleJavaScriptDialog",
          params: { accept },
        }),
      );
    }
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });
  const command = (method, params = {}) =>
    timeout(
      new Promise((resolve, reject) => {
        const request = ++id;
        pending.set(request, (response) =>
          response.error
            ? reject(Error(`CDP ${method} error: ${response.error.message}`))
            : resolve(response),
        );
        socket.send(JSON.stringify({ id: request, method, params }));
      }),
      15000,
      `CDP ${method}`,
    );
  await command("Page.enable");
  const evaluate = (expression) =>
    command("Runtime.evaluate", { expression, returnByValue: true }).then((response) => {
      if (response.result?.exceptionDetails) throw Error(response.result.exceptionDetails.text);
      return response.result?.result?.value;
    });
  let result = "RUNNING";
  for (let i = 0; i < 200 && result === "RUNNING"; i++) {
    result = await evaluate("document.querySelector('#result')?.textContent || 'RUNNING'");
    if (result === "RUNNING") await wait(100);
  }
  if (result === "RUNNING") {
    console.log("Browser workflow still RUNNING after 20s");
    console.log(
      "iframe:",
      await evaluate("document.querySelector('iframe')?.contentDocument?.body?.innerText"),
    );
  }
  socket.close();
  console.log(result);
  if (!result.startsWith("PASS")) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  const exited =
    browser.exitCode !== null
      ? Promise.resolve()
      : new Promise((resolve) => browser.once("exit", resolve));
  browser.kill();
  await timeout(exited, 2000, "Chromium shutdown").catch(() => {});
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
