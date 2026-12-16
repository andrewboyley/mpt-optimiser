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

const NOTHING_CHANGED = "Your holdings and the saved analysis are unchanged.";

function httpFailure(market: MarketProfile, symbol: string, status: number) {
  const { name } = market;
  if (status === 404)
    return `${symbol} was not found on the ${name}. ${NOTHING_CHANGED} Check the ticker.`;
  if (status === 429)
    return `The price service is busy, so ${symbol} was not fetched. ${NOTHING_CHANGED} Try again in a minute.`;
  return `The price service failed (${status}) for ${symbol}. ${NOTHING_CHANGED} Try again.`;
}

/** Turns a provider payload into a series, or a plain message that names the ticker. */
function readSeries(market: MarketProfile, symbol: string, body: unknown) {
  try {
    return parseHistorySeries(market, symbol, body);
  } catch {
    const empty = (body as { observations?: unknown } | null)?.observations;
    throw new Error(
      Array.isArray(empty) && empty.length === 0
        ? `The ${market.name} returned no price history for ${symbol}. ${NOTHING_CHANGED} Check the ticker.`
        : `The price service returned no usable price history for ${symbol}. ${NOTHING_CHANGED} Try again.`,
    );
  }
}

/** Keeps aborts and already-friendly errors; names a dropped connection or an offline browser. */
function friendly(market: MarketProfile, symbol: string, error: unknown): Error {
  if (error instanceof Error && error.name === "AbortError") return error;
  if (error instanceof TypeError || !(error instanceof Error))
    return new Error(
      globalThis.navigator?.onLine === false
        ? `You are offline, so ${symbol} could not be fetched. Your holdings are saved on this device. Reconnect and try again.`
        : `Could not reach the price service for ${symbol}. ${NOTHING_CHANGED} Check your connection and try again.`,
    );
  return error;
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
    if (!response.ok) throw new Error(httpFailure(market, symbol, response.status));
    const body = await response.json();
    const series = readSeries(market, symbol, body);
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
    const failure = friendly(market, symbol, error);
    if (cached && options.allowStale)
      return { series: cached.series, stale: true, storageAvailable };
    if (cached) throw new StaleHistoryError(`${failure.message} Cached prices are kept.`.trim());
    throw failure;
  }
}
