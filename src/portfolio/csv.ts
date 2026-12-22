import Papa from "papaparse";
import type { ImportRow, Valid } from "./holdings.ts";
import { LEGACY_CURRENCY, legacySymbol } from "./legacy-migration.ts";
import {
  AMOUNT_HINT,
  MAX_AMOUNT,
  MAX_CSV_CHARS,
  MAX_HOLDINGS,
  MAX_WALLET_NAME,
  isCurrency,
  parseAmount,
} from "./rules.ts";
import type { Portfolio } from "./types.ts";
import { isSymbol, normaliseSymbol } from "../market/symbol.ts";

type Format = "wallet" | "symbol" | "ticker";

// Prefix match so a unit suffix or longer header still matches; the first cell may be empty for ticker-indexed files.
const walletHeader = ([a, b, c, d]: string[]) =>
  a.startsWith("wallet") &&
  b.startsWith("symbol") &&
  c.startsWith("currency") &&
  d?.startsWith("value");
const symbolHeader = ([first, second, third]: string[]) =>
  first.startsWith("symbol") && second.startsWith("currency") && third?.startsWith("value");
const earlierHeader = ([first, second]: string[]) =>
  (first.startsWith("ticker") && (second.startsWith("value") || second.startsWith("amount"))) ||
  (first === "" && second.startsWith("amount"));

function formatOf(header: string[] | undefined): Format | undefined {
  if (!header) return undefined;
  if (header.length === 4 && walletHeader(header)) return "wallet";
  if (header.length === 3 && symbolHeader(header)) return "symbol";
  if (header.length === 2 && earlierHeader(header)) return "ticker";
}
const SHAPE: Record<Format, string> = {
  wallet: "a wallet, a symbol, a currency and a value",
  symbol: "a symbol, a currency and a value",
  ticker: "a ticker and a value",
};

/** Parses the whole file before any holding is returned, so a bad row never leaves a partial import. */
export function parseHoldingsCsv(text: string): Valid<ImportRow[]> {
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
  const format = formatOf(header);
  if (!header || !format)
    return {
      ok: false,
      message:
        "Expected wallet,symbol,currency,value (or the earlier symbol,currency,value or ticker,value).",
    };
  if (numbered.length > MAX_HOLDINGS)
    return {
      ok: false,
      message: `The CSV has too many rows; the limit is ${MAX_HOLDINGS} holdings.`,
    };
  const offset = format === "wallet" ? 1 : 0;
  const seen = new Set<string>();
  const currencyOfWallet = new Map<string, string>();
  const rows: ImportRow[] = [];
  for (const { cells, line } of numbered) {
    const fail = (reason: string): Valid<ImportRow[]> => ({
      ok: false,
      message: `Row ${line}: ${reason} Nothing was imported.`,
    });
    if (cells.length !== header.length)
      return fail(
        `expected ${SHAPE[format]}. Put a decimal comma in quotes, like "1234,50", or use semicolons.`,
      );
    const walletName = format === "wallet" ? cells[0].trim() : undefined;
    if (walletName !== undefined && (!walletName || walletName.length > MAX_WALLET_NAME))
      return fail(`the wallet name must be 1 to ${MAX_WALLET_NAME} characters.`);
    const bare = normaliseSymbol(cells[offset]);
    if (!isSymbol(bare)) return fail(`"${cells[offset].trim()}" is not a valid symbol.`);
    const ticker = format === "ticker" ? legacySymbol(bare) : bare;
    const currency = format === "ticker" ? LEGACY_CURRENCY : cells[offset + 1].trim().toUpperCase();
    if (!isCurrency(currency)) return fail(`"${currency}" is not a supported currency.`);
    if (walletName !== undefined) {
      const key = walletName.toLowerCase();
      const known = currencyOfWallet.get(key);
      if (known && known !== currency)
        return fail(`wallet ${walletName} has ${known} and ${currency} rows.`);
      currencyOfWallet.set(key, currency);
    }
    const key = `${walletName?.toLowerCase() ?? ""}\n${ticker}`;
    if (seen.has(key))
      return fail(`${ticker} is listed twice${walletName ? ` in ${walletName}` : ""}.`);
    const raw = cells[format === "ticker" ? 1 : offset + 2].trim();
    const value = parseAmount(raw, currency);
    if (value === undefined)
      return fail(
        `"${raw}" is not a valid value. ${AMOUNT_HINT} At most ${MAX_AMOUNT.toLocaleString("en-US")} ${currency}, with ${currency}'s decimals.`,
      );
    seen.add(key);
    rows.push(
      walletName === undefined
        ? { ticker, currency, value }
        : { wallet: walletName, ticker, currency, value },
    );
  }
  return { ok: true, value: rows };
}

/** One line per holding, grouped by wallet name in wallet order. */
export const holdingsCsv = (portfolio: Portfolio): string =>
  Papa.unparse(
    {
      fields: ["wallet", "symbol", "currency", "value"],
      data: portfolio.wallets.flatMap((w) =>
        w.holdings.map((h) => [w.name, h.ticker, h.currency, h.value]),
      ),
    },
    // OWASP CSV injection: a leading = + - @ tab CR or LF makes Papa prefix the cell with a quote.
    { newline: "\n", escapeFormulae: /^[=+\-@\t\r\n][\s\S]*$/ },
  ).trimEnd() + "\n";
