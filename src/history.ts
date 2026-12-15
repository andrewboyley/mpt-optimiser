import type { HistorySeries } from "./marketData";
import { StaleHistoryError } from "./stale-history-error.ts";

export type { HistoryObservation, HistorySeries } from "./marketData";

export const HISTORY_FORMAT_VERSION = 1;
export const HISTORY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const isJseTicker = (symbol: string) => /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol);

type CacheRecord = { key: string; formatVersion: number; series: HistorySeries };
type Options = {
  refresh?: boolean;
  allowStale?: boolean;
  fetcher?: typeof fetch;
  database?: IDBFactory;
  now?: number;
  signal?: AbortSignal;
};
export type HistoryResult = { series: HistorySeries; stale: boolean; storageAvailable: boolean };

const cacheKey = (symbol: string) => `yahoo:${symbol}:v${HISTORY_FORMAT_VERSION}`;
const databaseName = "mpt-market-history";

function validate(value: unknown, requested: string): HistorySeries {
  if (!value || typeof value !== "object") throw new Error("Invalid history response.");
  const series = value as HistorySeries;
  if (
    series.provider !== "yahoo" ||
    series.symbol !== `${requested}.JO` ||
    series.currency !== "ZAR" ||
    !["ZAc", "ZAR"].includes(series.sourceCurrency) ||
    series.timezone !== "Africa/Johannesburg" ||
    series.adjustment !== "adjusted-close" ||
    !Number.isFinite(Date.parse(series.retrievedAt)) ||
    !Array.isArray(series.observations) ||
    !series.observations.length
  )
    throw new Error("Invalid history response metadata.");
  let previous = "";
  for (const row of series.observations) {
    if (
      !row ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
      new Date(`${row.date}T00:00:00Z`).toISOString().slice(0, 10) !== row.date ||
      row.date <= previous ||
      !Number.isFinite(row.close) ||
      row.close <= 0
    )
      throw new Error("Invalid or unordered history observations.");
    previous = row.date;
  }
  return series;
}

function usableRecord(record: CacheRecord | undefined, symbol: string): CacheRecord | undefined {
  try {
    if (record?.formatVersion === HISTORY_FORMAT_VERSION) {
      validate(record.series, symbol);
      return record;
    }
  } catch {}
  return undefined;
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("series", { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readCache(factory: IDBFactory, key: string): Promise<CacheRecord | undefined> {
  const db = await openDatabase(factory);
  return new Promise((resolve, reject) => {
    const request = db.transaction("series").objectStore("series").get(key);
    request.onsuccess = () => {
      db.close();
      resolve(request.result);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function writeCache(factory: IDBFactory, symbol: string, record: CacheRecord): Promise<void> {
  const db = await openDatabase(factory);
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("series", "readwrite");
    const store = transaction.objectStore("series");
    const request = store.get(record.key);
    request.onsuccess = () => {
      const current = usableRecord(request.result, symbol);
      if (
        !current ||
        Date.parse(current.series.retrievedAt) <= Date.parse(record.series.retrievedAt)
      )
        store.put(record);
    };
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = transaction.onabort = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

const refreshGeneration = new Map<string, number>();

export async function getHistory(symbol: string, options: Options = {}): Promise<HistoryResult> {
  if (!isJseTicker(symbol)) throw new Error(`Invalid JSE ticker: ${symbol}`);
  const factory = options.database ?? globalThis.indexedDB;
  let cached: CacheRecord | undefined;
  let storageAvailable = true;
  try {
    cached = usableRecord(await readCache(factory, cacheKey(symbol)), symbol);
  } catch {
    storageAvailable = false;
  }

  const cacheAge = cached
    ? (options.now ?? Date.now()) - Date.parse(cached.series.retrievedAt)
    : Number.POSITIVE_INFINITY;
  const fresh = cached && cacheAge >= 0 && cacheAge < HISTORY_CACHE_MAX_AGE_MS;
  if (!options.refresh && fresh) return { series: cached!.series, stale: false, storageAvailable };

  const generation = (refreshGeneration.get(symbol) ?? 0) + 1;
  refreshGeneration.set(symbol, generation);
  try {
    const response = await (options.fetcher ?? fetch)(
      `/api/history?symbol=${encodeURIComponent(symbol)}`,
      { cache: "no-store", signal: options.signal },
    );
    if (!response.ok)
      throw new Error(
        response.status === 429
          ? "Market-data service is busy; try again later."
          : `Market-data request failed (${response.status}).`,
      );
    const series = validate(await response.json(), symbol);
    if (storageAvailable && refreshGeneration.get(symbol) === generation) {
      try {
        await writeCache(factory, symbol, {
          key: cacheKey(symbol),
          formatVersion: HISTORY_FORMAT_VERSION,
          series,
        });
      } catch {
        storageAvailable = false;
      }
    }
    return { series, stale: false, storageAvailable };
  } catch (error) {
    if (cached && options.allowStale)
      return { series: cached.series, stale: true, storageAvailable };
    if (cached)
      throw new StaleHistoryError(
        `Refresh failed; cached history is preserved. ${error instanceof Error ? error.message : ""}`.trim(),
      );
    throw error;
  }
}
