import Papa from "papaparse";
import type { Holding } from "../analysis.ts";
import type { Valid } from "./holdings.ts";
import { defaultMarket } from "../market/default.ts";
import { isTicker, normaliseTicker } from "../market/profile.ts";
import { AMOUNT_HINT, MAX_CSV_CHARS, MAX_HOLDINGS, parseAmount } from "./rules.ts";

// Prefix match so a unit suffix or longer header still matches; the first cell may be empty for ticker-indexed files.
const isExpectedHeader = ([first, second]: string[]) =>
  (first.startsWith("ticker") && (second.startsWith("value") || second.startsWith("amount"))) ||
  (first === "" && second.startsWith("amount"));

/** Parses the whole file before any holding is returned, so a bad row never leaves a partial import. */
export function parseHoldingsCsv(text: string): Valid<Holding[]> {
  if (text.length > MAX_CSV_CHARS)
    return {
      ok: false,
      message: `The CSV is too large; the limit is ${MAX_CSV_CHARS} characters.`,
    };
  // Spreadsheets in comma-decimal locales export semicolons; a header with only semicolons means that.
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const parsed = Papa.parse<string[]>(text, { delimiter });
  if (parsed.errors.some((error) => error.type === "Quotes"))
    return { ok: false, message: "Malformed CSV quoting." };
  const numbered = parsed.data
    .map((cells, index) => ({ cells, line: index + 1 }))
    .filter(({ cells }) => !(cells.length === 1 && cells[0].trim() === ""));
  const header = numbered.shift()?.cells.map((cell) => cell.trim().toLowerCase());
  if (header?.length !== 2 || !isExpectedHeader(header))
    return { ok: false, message: "Expected ticker,value or a ticker-indexed amount CSV." };
  if (numbered.length > MAX_HOLDINGS)
    return {
      ok: false,
      message: `The CSV has too many rows; the limit is ${MAX_HOLDINGS} holdings.`,
    };
  const seen = new Set<string>();
  const holdings: Holding[] = [];
  for (const { cells, line } of numbered) {
    const fail = (reason: string): Valid<Holding[]> => ({
      ok: false,
      message: `Row ${line}: ${reason} Nothing was imported.`,
    });
    if (cells.length !== 2)
      return fail(
        `expected a ticker and a value. Put a decimal comma in quotes, like "1234,50", or use semicolons.`,
      );
    const ticker = normaliseTicker(defaultMarket, cells[0]);
    if (!isTicker(defaultMarket, ticker))
      return fail(`"${cells[0].trim()}" is not a valid ${defaultMarket.name} ticker.`);
    if (seen.has(ticker)) return fail(`${ticker} is listed twice.`);
    const value = parseAmount(cells[1].trim());
    if (value === undefined)
      return fail(
        `"${cells[1].trim()}" is not a valid value. ${AMOUNT_HINT} At most ${defaultMarket.maxAmount.toLocaleString("en-US")} ${defaultMarket.currency}.`,
      );
    seen.add(ticker);
    holdings.push({ ticker, value });
  }
  return { ok: true, value: holdings };
}

export const holdingsCsv = (holdings: Holding[]): string =>
  Papa.unparse(
    { fields: ["ticker", "value"], data: holdings.map((h) => [h.ticker, h.value]) },
    // OWASP CSV injection: a leading = + - @ tab CR or LF makes Papa prefix the cell with a quote.
    { newline: "\n", escapeFormulae: /^[=+\-@\t\r\n][\s\S]*$/ },
  ).trimEnd() + "\n";
