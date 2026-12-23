import { isSymbol } from "../../src/market/symbol.ts";
import { observationsSchema } from "../../src/market/series-rule.ts";
import { localDate } from "../../src/market/dates.ts";

// Yahoo quotes some lines in a minor unit; the adapter divides them into the major currency.
const SUB_UNITS = { GBp: ["GBP", 100], ZAc: ["ZAR", 100], ILA: ["ILS", 100] };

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
      "cross-origin-resource-policy": "same-origin",
      ...headers,
    },
  });

// Daily bars change once a day; five minutes still keeps a burst of identical lookups off Yahoo.
export const CDN_CACHE = {
  "cache-control": "public, max-age=0, must-revalidate",
  "netlify-cdn-cache-control": "public, s-maxage=300, stale-while-revalidate=60",
};

export const methodNotAllowed = () =>
  json(405, { error: "method_not_allowed", message: "Use GET." }, { allow: "GET" });

const SAFE_CODES = new Set(["upstream_unavailable", "upstream_throttled", "invalid_response"]);
// Only errors this module raised with a known code may show their message; anything else is generic.
export const safeFailure = (error) =>
  SAFE_CODES.has(error?.code)
    ? { error: error.code, message: error.message }
    : { error: "invalid_response", message: "The upstream response could not be used." };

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
  if (!isSymbol(symbol)) throw new Error("Malformed symbol.");
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  if (
    !result ||
    meta?.symbol !== symbol ||
    typeof meta?.currency !== "string" ||
    !meta.currency ||
    typeof meta?.instrumentType !== "string" ||
    !meta.instrumentType ||
    typeof meta?.exchangeTimezoneName !== "string"
  ) {
    throw new Error("Yahoo returned unexpected instrument or market metadata.");
  }
  const [currency, divisor] = SUB_UNITS[meta.currency] ?? [meta.currency, 1];

  const timestamps = result.timestamp;
  const adjusted = result.indicators?.adjclose?.[0]?.adjclose;
  const unadjusted = !Array.isArray(adjusted);
  const closes = unadjusted ? result.indicators?.quote?.[0]?.close : adjusted;
  if (
    !Array.isArray(timestamps) ||
    !Array.isArray(closes) ||
    timestamps.length !== closes.length ||
    timestamps.length > 1500
  ) {
    throw new Error("Yahoo returned malformed or oversized history.");
  }

  const observations = [];
  const seenDates = new Set();
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = closes[i];
    if (!Number.isFinite(timestamps[i])) throw new Error("Yahoo returned an invalid timestamp.");
    if (close == null) continue;
    if (!Number.isFinite(close) || close <= 0)
      throw new Error("Yahoo returned an invalid close observation.");
    const date = localDate(meta.exchangeTimezoneName, new Date(timestamps[i] * 1000));
    if (seenDates.has(date)) throw new Error("Yahoo returned duplicate local session dates.");
    seenDates.add(date);
    observations.push({ date, close: close / divisor });
  }
  observations.sort((a, b) => a.date.localeCompare(b.date));
  const parsed = observationsSchema.min(1).safeParse(observations);
  if (!parsed.success) throw new Error("Yahoo returned no usable close observations.");

  return {
    provider: "yahoo",
    symbol,
    currency,
    exchange: meta.fullExchangeName ?? meta.exchangeName ?? "",
    type: meta.instrumentType,
    timezone: meta.exchangeTimezoneName,
    unadjusted,
    retrievedAt: now.toISOString(),
    observations,
  };
}

export async function fetchYahooHistory(symbol, fetchImpl = fetch) {
  if (!isSymbol(symbol)) throw new Error("Malformed symbol.");
  const upstream = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`,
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
      redirect: "error",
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
      throw Object.assign(new Error("Yahoo could not provide history for this symbol."), {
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

export function failureResponse(error) {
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
    return json(503, { error: error.code, message: error.message }, { "retry-after": "60" });
  return json(502, safeFailure(error));
}

export default async function handler(request) {
  if (request.method !== "GET") return methodNotAllowed();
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
  if (!isSymbol(symbol)) {
    return json(400, {
      error: "invalid_symbol",
      message: "Enter a symbol using letters, numbers, dots, hyphens, = or ^.",
    });
  }

  try {
    return json(200, await fetchYahooHistory(symbol), CDN_CACHE);
  } catch (error) {
    return failureResponse(error);
  }
}
