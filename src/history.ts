import { readRecord, writeRecord, type CacheRecord } from "./market/history-cache.ts";
import { parseHistorySeries, type HistorySeries } from "./market/series-rule.ts";
import { isSymbol } from "./market/symbol.ts";
import { StaleHistoryError } from "./stale-history-error.ts";

export type { HistoryObservation, HistorySeries } from "./market/series-rule.ts";

export const HISTORY_FORMAT_VERSION = 2;
export const HISTORY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Clock drift tolerated before a record dated in the future is treated as corrupt. */
const CACHE_CLOCK_SKEW_MS = 5 * 60 * 1000;

type Options = {
  refresh?: boolean;
  allowStale?: boolean;
  fetcher?: typeof fetch;
  database?: IDBFactory;
  now?: number;
  signal?: AbortSignal;
  /** Longest wait for the price service; the function itself gives up after 8 seconds. */
  timeoutMs?: number;
};
export type HistoryResult = { series: HistorySeries; stale: boolean; storageAvailable: boolean };

/** What is loaded: a price history by provider symbol, or an FX pair. The key and url follow from it. */
type Source = { key: string; symbol: string; url: string };
const cacheKey = (source: Source) => `${source.key}:v${HISTORY_FORMAT_VERSION}`;

function usableRecord(
  record: CacheRecord | undefined,
  symbol: string,
  now: number,
): CacheRecord | undefined {
  try {
    if (record?.formatVersion === HISTORY_FORMAT_VERSION) {
      const { retrievedAt } = parseHistorySeries(symbol, record.series);
      return Date.parse(retrievedAt) > now + CACHE_CLOCK_SKEW_MS ? undefined : record;
    }
  } catch {}
  return undefined;
}

const NOTHING_CHANGED = "Your holdings and the saved analysis are unchanged.";

function httpFailure(symbol: string, status: number) {
  if (status === 404) return `${symbol} was not found. ${NOTHING_CHANGED} Check the symbol.`;
  if (status === 429)
    return `The price service is busy, so ${symbol} was not fetched. ${NOTHING_CHANGED} Try again in a minute.`;
  return `The price service failed (${status}) for ${symbol}. ${NOTHING_CHANGED} Try again.`;
}

/** Turns a provider payload into a series, or a plain message that names the ticker. */
function readSeries(symbol: string, body: unknown) {
  try {
    return parseHistorySeries(symbol, body);
  } catch {
    const empty = (body as { observations?: unknown } | null)?.observations;
    throw new Error(
      Array.isArray(empty) && empty.length === 0
        ? `The price service returned no price history for ${symbol}. ${NOTHING_CHANGED} Check the symbol.`
        : `The price service returned no usable price history for ${symbol}. ${NOTHING_CHANGED} Try again.`,
    );
  }
}

/** Keeps aborts and already-friendly errors; names a dropped connection or an offline browser. */
function friendly(symbol: string, error: unknown): Error {
  if (error instanceof Error && error.name === "AbortError") return error;
  if (error instanceof Error && error.name === "TimeoutError")
    return new Error(
      `The price service took too long for ${symbol}. ${NOTHING_CHANGED} Try again.`,
    );
  if (error instanceof TypeError || !(error instanceof Error))
    return new Error(
      globalThis.navigator?.onLine === false
        ? `You are offline, so ${symbol} could not be fetched. Your holdings are saved on this device. Reconnect and try again.`
        : `Could not reach the price service for ${symbol}. ${NOTHING_CHANGED} Check your connection and try again.`,
    );
  return error;
}

const refreshGeneration = new Map<string, number>();

export function getHistory(symbol: string, options: Options = {}): Promise<HistoryResult> {
  if (!isSymbol(symbol)) return Promise.reject(new Error(`Invalid symbol: ${symbol}`));
  return load(
    { key: `history:${symbol}`, symbol, url: `/api/history?symbol=${encodeURIComponent(symbol)}` },
    options,
  );
}

const isCurrency = (value: string) => /^[A-Z]{3}$/.test(value);

/** Daily FX series for one pair; the symbol is the two codes joined, e.g. USDEUR. */
export function getFx(base: string, quote: string, options: Options = {}): Promise<HistoryResult> {
  if (!isCurrency(base) || !isCurrency(quote))
    return Promise.reject(new Error(`Invalid currency: ${base}${quote}`));
  const symbol = `${base}${quote}`;
  return load({ key: `fx:${symbol}`, symbol, url: `/api/fx?base=${base}&quote=${quote}` }, options);
}

async function load(source: Source, options: Options): Promise<HistoryResult> {
  const { symbol } = source;
  const factory = options.database ?? globalThis.indexedDB;
  const key = cacheKey(source);
  const now = options.now ?? Date.now();
  let cached: CacheRecord | undefined;
  let storageAvailable = true;
  try {
    cached = usableRecord(await readRecord(factory, key), symbol, now);
  } catch {
    storageAvailable = false;
  }

  const cacheAge = cached ? now - Date.parse(cached.series.retrievedAt) : Number.POSITIVE_INFINITY;
  const fresh = cached && cacheAge >= 0 && cacheAge < HISTORY_CACHE_MAX_AGE_MS;
  if (!options.refresh && fresh) return { series: cached!.series, stale: false, storageAvailable };

  const generation = (refreshGeneration.get(key) ?? 0) + 1;
  refreshGeneration.set(key, generation);
  try {
    const response = await (options.fetcher ?? fetch)(source.url, {
      cache: "no-store",
      signal: AbortSignal.any([
        AbortSignal.timeout(options.timeoutMs ?? 15_000),
        ...(options.signal ? [options.signal] : []),
      ]),
    });
    if (!response.ok) throw new Error(httpFailure(symbol, response.status));
    const body = await response.json();
    const series = readSeries(symbol, body);
    if (storageAvailable && refreshGeneration.get(key) === generation) {
      try {
        await writeRecord(
          factory,
          { key, formatVersion: HISTORY_FORMAT_VERSION, series },
          (existing) => usableRecord(existing, symbol, now) !== undefined,
        );
      } catch {
        storageAvailable = false;
      }
    }
    return { series, stale: false, storageAvailable };
  } catch (error) {
    const failure = friendly(symbol, error);
    if (cached && options.allowStale)
      return { series: cached.series, stale: true, storageAvailable };
    if (cached) throw new StaleHistoryError(`${failure.message} Cached prices are kept.`.trim());
    throw failure;
  }
}
