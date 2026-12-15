import Papa from "papaparse";
import type { Holding } from "../analysis.ts";
import type { Valid } from "./holdings.ts";
import { defaultMarket } from "../market/default.ts";
import { isTicker, normaliseTicker } from "../market/profile.ts";
import { isAmount } from "./rules.ts";

const isExpectedHeader = ([first, second]: string[]) =>
  (first === "ticker" && (second === "value" || second === "amount")) ||
  (first === "" && second === "amount");

/** Parses the whole file before any holding is returned, so a bad row never leaves a partial import. */
export function parseHoldingsCsv(text: string): Valid<Holding[]> {
  const parsed = Papa.parse<string[]>(text, { delimiter: "," });
  if (parsed.errors.some((error) => error.type === "Quotes"))
    return { ok: false, message: "Malformed CSV quoting." };
  const rows = parsed.data;
  const last = rows.at(-1);
  if (last?.length === 1 && last[0] === "") rows.pop();
  const header = rows.shift()?.map((cell) => cell.trim().toLowerCase());
  if (header?.length !== 2 || !isExpectedHeader(header))
    return { ok: false, message: "Expected ticker,value or a ticker-indexed amount CSV." };
  const seen = new Set<string>();
  const holdings: Holding[] = [];
  for (const [index, cells] of rows.entries()) {
    const ticker = normaliseTicker(cells[0] ?? "");
    const raw = cells[1]?.trim();
    const value = Number(raw);
    if (
      cells.length !== 2 ||
      !isTicker(defaultMarket, ticker) ||
      !raw ||
      !isAmount(value) ||
      seen.has(ticker)
    )
      return { ok: false, message: `Invalid or duplicate holding on row ${index + 2}.` };
    seen.add(ticker);
    holdings.push({ ticker, value });
  }
  return { ok: true, value: holdings };
}

export const holdingsCsv = (holdings: Holding[]): string =>
  Papa.unparse(
    { fields: ["ticker", "value"], data: holdings.map((h) => [h.ticker, h.value]) },
    { newline: "\n" },
  ).trimEnd() + "\n";
