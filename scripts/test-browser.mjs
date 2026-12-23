import { spawn } from "node:child_process";
import { createServer } from "vite";

const suites = [
  "test:portfolio",
  "test:playwright",
  "test:ui",
  "test:app-ux",
  "test:trade-first",
  "test:per-wallet",
  "test:multi-currency",
  "test:risk",
  "test:charts",
  "test:ticker-search",
  "test:help",
  "test:streamline-ux",
  "test:input-validation",
  "test:analysis-snapshot",
  "test:history",
  "test:rebalance",
  "test:wallets",
  "test:ux-flow",
  "test:csp",
  "test:boundary",
  "test:trades-nav",
  "test:dev-smoke",
  "test:readme-images",
];

// Vite's own API gives a free port (port 0) and a clean shutdown without a custom process manager.
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
await server.listen();
const baseUrl = server.resolvedUrls.local[0].replace(/\/$/, "");
const failed = [];
try {
  for (const suite of suites) {
    const status = await new Promise((resolve) =>
      spawn("npm", ["run", suite], {
        stdio: "inherit",
        env: { ...process.env, PLAYWRIGHT_BASE_URL: baseUrl },
      }).on("close", resolve),
    );
    if (status !== 0) failed.push(suite);
  }
} finally {
  await server.close();
}
if (failed.length) {
  console.error(`Browser suites failed: ${failed.join(", ")}`);
  process.exit(1);
}
