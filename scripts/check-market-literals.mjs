import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Allowlist lives in market-literals.json; `pending` lists known violators; empty it as literals move into adapters/config.
const config = JSON.parse(readFileSync(new URL("./market-literals.json", import.meta.url)));
const pattern = new RegExp(config.literals.join("|"), config.flags);
const files = execFileSync("git", ["ls-files", ...config.scan], { encoding: "utf8" })
  .split("\n")
  .filter(
    (f) =>
      f &&
      ![...config.allowlist.map((a) => a.path), ...config.pending].some((a) => f.startsWith(a)),
  );
const hits = [];
for (const file of files) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 100)}`);
    });
}
if (hits.length) {
  console.error(
    `Market literals in shared modules (allowlist: scripts/market-literals.json):\n${hits.join("\n")}`,
  );
  process.exit(1);
}
console.log("No market literals outside the allowlist.");
