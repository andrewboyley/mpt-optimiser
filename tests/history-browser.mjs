import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const profile = await mkdtemp(join(tmpdir(), "history-browser-"));
const serverUrl = "http://127.0.0.1:4297";
const server = spawn(
  process.execPath,
  [
    join(root, "node_modules/vite/bin/vite.js"),
    "--host",
    "127.0.0.1",
    "--port",
    "4297",
    "--strictPort",
    "--bypass-lock",
  ],
  { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
);
let browser;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let serverOutput = "";
let serverSpawnError;
server.on("error", (error) => {
  serverSpawnError = error;
});
for (const stream of [server.stdout, server.stderr]) {
  stream.setEncoding("utf8");
  stream.on("data", (text) => {
    serverOutput = (serverOutput + text).slice(-4000);
  });
}

const stop = async (child) => {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  const stopped = await Promise.race([exited.then(() => true), wait(3000).then(() => false)]);
  if (!stopped) {
    child.kill("SIGKILL");
    await exited;
  }
};

try {
  let ready = false;
  const startupDeadline = Date.now() + 10_000;
  while (Date.now() < startupDeadline) {
    if (serverSpawnError) throw Error(`Could not start Vite: ${serverSpawnError.message}`);
    if (server.exitCode !== null || server.signalCode !== null)
      throw Error(
        `Vite exited before becoming ready (${server.exitCode ?? server.signalCode}).\n${serverOutput || "No server output captured."}`,
      );
    try {
      const response = await fetch(`${serverUrl}/tests/history-browser.html`, {
        signal: AbortSignal.timeout(500),
      });
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    if (!ready) await wait(100);
  }
  if (!ready)
    throw Error(
      `Vite did not become ready at ${serverUrl} within 10 seconds.\n${serverOutput || "No server output captured."}`,
    );
  browser = spawn(
    "chromium",
    [
      "--headless",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      `${serverUrl}/tests/history-browser.html`,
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
  if (!port) throw Error("Chromium did not start");
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    page = pages.find((item) => item.url.includes("history-browser.html"));
    if (!page) await wait(100);
  }
  if (!page) throw Error("History test page did not open");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let id = 0;
  const evaluate = (expression) =>
    new Promise((resolve) => {
      const request = ++id;
      const listener = (event) => {
        const response = JSON.parse(event.data);
        if (response.id === request) {
          socket.removeEventListener("message", listener);
          resolve(response.result?.result?.value);
        }
      };
      socket.addEventListener("message", listener);
      socket.send(
        JSON.stringify({
          id: request,
          method: "Runtime.evaluate",
          params: { expression, returnByValue: true },
        }),
      );
    });
  let result = "RUNNING";
  for (let i = 0; i < 300 && result === "RUNNING"; i++) {
    result = await evaluate("document.querySelector('#result')?.textContent || 'RUNNING'");
    if (result === "RUNNING") await wait(100);
  }
  if (result === "RUNNING") result = `FAIL timed out: ${await evaluate("document.body.innerText")}`;
  socket.close();
  console.log(result);
  if (!result.startsWith("PASS")) process.exitCode = 1;
} finally {
  await Promise.all([stop(browser), stop(server)]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
