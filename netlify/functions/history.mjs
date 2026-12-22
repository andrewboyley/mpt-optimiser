import { defaultMarket as market } from "../../src/market/default.ts";
import { isTicker } from "../../src/market/profile.ts";
import { parseHistorySeries } from "../../src/market/series-rule.ts";
import { localDate } from "../../src/market/dates.ts";

const validTicker = (symbol) => isTicker(market, symbol);
const yahooSymbol = (symbol) => market.symbolFor(symbol);

export const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      // Netlify [[headers]] do not apply to function responses.
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...headers,
    },
  });

export async function readLimited(response, limit) {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Yahoo response exceeded the size limit.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export const config = {
  path: "/api/history",
  rateLimit: {
    windowLimit: 30,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};

export function historyFromYahoo(data, symbol, now = new Date()) {
  if (!validTicker(symbol)) throw new Error("Malformed JSE ticker identifier.");
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  if (
    !result ||
    meta?.symbol !== yahooSymbol(symbol) ||
    meta?.exchangeName !== market.providerExchange ||
    !Object.hasOwn(market.sourceCurrencies, meta?.currency) ||
    meta?.exchangeTimezoneName !== market.calendar.timezone
  ) {
    throw new Error("Yahoo returned unexpected instrument or market metadata.");
  }

  const timestamps = result.timestamp;
  const closes = result.indicators?.adjclose?.[0]?.adjclose;
  if (
    !Array.isArray(timestamps) ||
    !Array.isArray(closes) ||
    timestamps.length !== closes.length ||
    timestamps.length > 1500
  ) {
    throw new Error("Yahoo returned malformed or oversized adjusted history.");
  }

  const observations = [];
  const seenDates = new Set();
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = closes[i];
    if (!Number.isFinite(timestamps[i]))
      throw new Error("Yahoo returned an invalid adjusted-close timestamp.");
    if (close == null) continue;
    if (!Number.isFinite(close) || close <= 0)
      throw new Error("Yahoo returned an invalid adjusted-close observation.");
    const date = localDate(market.calendar.timezone, new Date(timestamps[i] * 1000));
    if (seenDates.has(date))
      throw new Error("Yahoo returned duplicate exchange-local session dates.");
    seenDates.add(date);
    observations.push({ date, close: close / market.sourceCurrencies[meta.currency] });
  }
  if (!observations.length)
    throw new Error("Yahoo returned no usable adjusted-close observations.");
  observations.sort((a, b) => a.date.localeCompare(b.date));

  return parseHistorySeries(market, symbol, {
    provider: market.provider,
    symbol: yahooSymbol(symbol),
    currency: market.currency,
    sourceCurrency: meta.currency,
    timezone: market.calendar.timezone,
    adjustment: market.adjustment,
    retrievedAt: now.toISOString(),
    observations,
  });
}

export async function fetchYahooHistory(symbol, fetchImpl = fetch) {
  if (!validTicker(symbol)) throw new Error("Malformed JSE ticker identifier.");
  const upstream = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol(symbol))}`,
  );
  upstream.search = new URLSearchParams({
    range: "5y",
    interval: "1d",
    events: "div,splits",
  }).toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(upstream, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (response.status === 429) {
      throw Object.assign(
        new Error("Yahoo is temporarily throttling history requests. Try again later."),
        { code: "upstream_throttled" },
      );
    }
    if (!response.ok) {
      throw Object.assign(new Error(`Yahoo history request failed (HTTP ${response.status}).`), {
        code: "upstream_unavailable",
      });
    }
    let text;
    try {
      text = await readLimited(response, 3_000_000);
    } catch (error) {
      throw Object.assign(error, { code: "invalid_response" });
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw Object.assign(new Error("Yahoo returned malformed JSON."), {
        code: "invalid_response",
      });
    }
    if (data?.chart?.error) {
      throw Object.assign(new Error("Yahoo could not provide history for this JSE ticker."), {
        code: "unknown_instrument",
      });
    }
    try {
      return historyFromYahoo(data, symbol);
    } catch (error) {
      throw Object.assign(error, { code: "invalid_response" });
    }
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(request) {
  if (request.method !== "GET")
    return json(405, { error: "method_not_allowed", message: "Use GET." });
  const url = new URL(request.url);
  if (
    [...url.searchParams.keys()].some((key) => key !== "symbol") ||
    url.searchParams.getAll("symbol").length !== 1
  ) {
    return json(400, {
      error: "invalid_request",
      message: "Provide exactly one symbol query parameter and no others.",
    });
  }
  const symbol = url.searchParams.get("symbol");
  if (!validTicker(symbol)) {
    return json(400, {
      error: "invalid_ticker",
      message: "Enter a JSE ticker using letters, numbers, dots or hyphens.",
    });
  }

  try {
    return json(200, await fetchYahooHistory(symbol));
  } catch (error) {
    if (error?.name === "AbortError") {
      return json(504, {
        error: "upstream_timeout",
        message: "Yahoo history request timed out. Try again later.",
      });
    }
    if (error?.code === "unknown_instrument")
      return json(404, { error: error.code, message: error.message });
    if (error instanceof TypeError) {
      return json(502, {
        error: "upstream_unavailable",
        message: "Yahoo history is temporarily unavailable.",
      });
    }
    if (error?.code === "upstream_throttled")
      return json(503, { error: error.code, message: error.message });
    return json(502, { error: error?.code ?? "invalid_response", message: error.message });
  }
}
