import { defaultMarket } from "./market/default.ts";
import { readRecord, writeRecord, type CacheRecord } from "./market/history-cache.ts";
import { isTicker, type MarketProfile } from "./market/profile.ts";
import { parseHistorySeries, type HistorySeries } from "./market/series-rule.ts";
import { StaleHistoryError } from "./stale-history-error.ts";

export type { HistoryObservation, HistorySeries } from "./market/series-rule.ts";

export const HISTORY_FORMAT_VERSION = 1;
export const HISTORY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const isSupportedTicker = (symbol: string) => isTicker(defaultMarket, symbol);

type Options = {
  refresh?: boolean;
  allowStale?: boolean;
  fetcher?: typeof fetch;
  database?: IDBFactory;
  market?: MarketProfile;
  now?: number;
  signal?: AbortSignal;
};
export type HistoryResult = { series: HistorySeries; stale: boolean; storageAvailable: boolean };

const cacheKey = (market: MarketProfile, symbol: string) =>
  `${market.cacheKeyPrefix}:${symbol}:v${HISTORY_FORMAT_VERSION}`;

function usableRecord(
  market: MarketProfile,
  record: CacheRecord | undefined,
  symbol: string,
): CacheRecord | undefined {
  try {
    if (record?.formatVersion === HISTORY_FORMAT_VERSION) {
      parseHistorySeries(market, symbol, record.series);
      return record;
    }
  } catch {}
  return undefined;
}

const refreshGeneration = new Map<string, number>();

export async function getHistory(symbol: string, options: Options = {}): Promise<HistoryResult> {
  const market = options.market ?? defaultMarket;
  if (!isTicker(market, symbol)) throw new Error(`Invalid ${market.name} ticker: ${symbol}`);
  const factory = options.database ?? globalThis.indexedDB;
  const key = cacheKey(market, symbol);
  let cached: CacheRecord | undefined;
  let storageAvailable = true;
  try {
    cached = usableRecord(market, await readRecord(factory, key), symbol);
  } catch {
    storageAvailable = false;
  }

  const cacheAge = cached
    ? (options.now ?? Date.now()) - Date.parse(cached.series.retrievedAt)
    : Number.POSITIVE_INFINITY;
  const fresh = cached && cacheAge >= 0 && cacheAge < HISTORY_CACHE_MAX_AGE_MS;
  if (!options.refresh && fresh) return { series: cached!.series, stale: false, storageAvailable };

  const generation = (refreshGeneration.get(key) ?? 0) + 1;
  refreshGeneration.set(key, generation);
  try {
    const response = await (options.fetcher ?? fetch)(market.historyUrl(symbol), {
      cache: "no-store",
      signal: options.signal,
    });
    if (!response.ok)
      throw new Error(
        response.status === 429
          ? "Market-data service is busy; try again later."
          : `Market-data request failed (${response.status}).`,
      );
    const series = parseHistorySeries(market, symbol, await response.json());
    if (storageAvailable && refreshGeneration.get(key) === generation) {
      try {
        await writeRecord(
          factory,
          { key, formatVersion: HISTORY_FORMAT_VERSION, series },
          (existing) => usableRecord(market, existing, symbol) !== undefined,
        );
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
