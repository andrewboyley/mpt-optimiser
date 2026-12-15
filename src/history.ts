import { defaultMarket } from "./market/default.ts";
import { readRecord, writeRecord, type CacheRecord } from "./market/history-cache.ts";
import { isTicker, type MarketProfile } from "./market/profile.ts";
import { parseHistorySeries, type HistorySeries } from "./market/series-rule.ts";
import { StaleHistoryError } from "./stale-history-error.ts";

export type { HistoryObservation, HistorySeries } from "./market/series-rule.ts";

export const HISTORY_FORMAT_VERSION = 1;
export const HISTORY_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Clock drift tolerated before a record dated in the future is treated as corrupt. */
const CACHE_CLOCK_SKEW_MS = 5 * 60 * 1000;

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
  now: number,
): CacheRecord | undefined {
  try {
    if (record?.formatVersion === HISTORY_FORMAT_VERSION) {
      const { retrievedAt } = parseHistorySeries(market, symbol, record.series);
      return Date.parse(retrievedAt) > now + CACHE_CLOCK_SKEW_MS ? undefined : record;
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
  const now = options.now ?? Date.now();
  let cached: CacheRecord | undefined;
  let storageAvailable = true;
  try {
    cached = usableRecord(market, await readRecord(factory, key), symbol, now);
  } catch {
    storageAvailable = false;
  }

  const cacheAge = cached ? now - Date.parse(cached.series.retrievedAt) : Number.POSITIVE_INFINITY;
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
          (existing) => usableRecord(market, existing, symbol, now) !== undefined,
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
