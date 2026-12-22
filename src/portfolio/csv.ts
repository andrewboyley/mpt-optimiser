import Papa from "papaparse";
import type { Valid } from "./holdings.ts";
import { LEGACY_CURRENCY, legacySymbol } from "./legacy-migration.ts";
import {
  AMOUNT_HINT,
  MAX_AMOUNT,
  MAX_CSV_CHARS,
  MAX_HOLDINGS,
  isCurrency,
  parseAmount,
} from "./rules.ts";
import type { Holding } from "./types.ts";
import { isSymbol, normaliseSymbol } from "../market/symbol.ts";

type CsvHolding = Pick<Holding, "ticker" | "value" | "currency">;

// Prefix match so a unit suffix or longer header still matches; the first cell may be empty for ticker-indexed files.
const isCurrentHeader = ([first, second, third]: string[]) =>
  first.startsWith("symbol") && second.startsWith("currency") && third?.startsWith("value");
const isEarlierHeader = ([first, second]: string[]) =>
  (first.startsWith("ticker") && (second.startsWith("value") || second.startsWith("amount"))) ||
  (first === "" && second.startsWith("amount"));

/** Parses the whole file before any holding is returned, so a bad row never leaves a partial import. */
export function parseHoldingsCsv(text: string): Valid<CsvHolding[]> {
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
  const width = header?.length;
  const current = width === 3 && isCurrentHeader(header!);
  if (!header || !(current || (width === 2 && isEarlierHeader(header))))
    return { ok: false, message: "Expected symbol,currency,value (or the earlier ticker,value)." };
  if (numbered.length > MAX_HOLDINGS)
    return {
      ok: false,
      message: `The CSV has too many rows; the limit is ${MAX_HOLDINGS} holdings.`,
    };
  const seen = new Set<string>();
  const holdings: CsvHolding[] = [];
  for (const { cells, line } of numbered) {
    const fail = (reason: string): Valid<CsvHolding[]> => ({
      ok: false,
      message: `Row ${line}: ${reason} Nothing was imported.`,
    });
    if (cells.length !== width)
      return fail(
        `expected ${current ? "a symbol, a currency and a value" : "a ticker and a value"}. Put a decimal comma in quotes, like "1234,50", or use semicolons.`,
      );
    const bare = normaliseSymbol(cells[0]);
    if (!isSymbol(bare)) return fail(`"${cells[0].trim()}" is not a valid symbol.`);
    const ticker = current ? bare : legacySymbol(bare);
    const currency = current ? cells[1].trim().toUpperCase() : LEGACY_CURRENCY;
    if (!isCurrency(currency)) return fail(`"${currency}" is not a supported currency.`);
    if (seen.has(ticker)) return fail(`${ticker} is listed twice.`);
    const raw = cells[current ? 2 : 1].trim();
    const value = parseAmount(raw, currency);
    if (value === undefined)
      return fail(
        `"${raw}" is not a valid value. ${AMOUNT_HINT} At most ${MAX_AMOUNT.toLocaleString("en-US")} ${currency}, with ${currency}'s decimals.`,
      );
    seen.add(ticker);
    holdings.push({ ticker, value, currency });
  }
  return { ok: true, value: holdings };
}

export const holdingsCsv = (holdings: CsvHolding[]): string =>
  Papa.unparse(
    {
      fields: ["symbol", "currency", "value"],
      data: holdings.map((h) => [h.ticker, h.currency, h.value]),
    },
    // OWASP CSV injection: a leading = + - @ tab CR or LF makes Papa prefix the cell with a quote.
    { newline: "\n", escapeFormulae: /^[=+\-@\t\r\n][\s\S]*$/ },
  ).trimEnd() + "\n";
