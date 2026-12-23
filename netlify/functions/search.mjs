import { json, methodNotAllowed, readLimited, safeFailure } from "./history.mjs";

export const config = {
  path: "/api/search",
  rateLimit: {
    windowLimit: 60,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};

const fail = (code, message) => Object.assign(new Error(message), { code });

export async function searchYahoo(query, fetchImpl = fetch) {
  const upstream = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  upstream.search = new URLSearchParams({
    q: query,
    quotesCount: "8",
    newsCount: "0",
    enableFuzzyQuery: "true",
  }).toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(upstream, {
      redirect: "error",
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (response.status === 429)
      throw fail("upstream_throttled", "Symbol search is temporarily throttled. Try again later.");
    if (!response.ok)
      throw fail("upstream_unavailable", `Symbol search failed (HTTP ${response.status}).`);
    let data;
    try {
      data = JSON.parse(await readLimited(response, 500_000));
    } catch {
      throw fail("invalid_response", "Symbol search returned malformed JSON.");
    }
    if (!Array.isArray(data?.quotes))
      throw fail("invalid_response", "Symbol search returned an unexpected shape.");
    return data.quotes
      .filter((row) => typeof row?.symbol === "string" && row.symbol)
      .map((row) => ({
        symbol: row.symbol,
        name: row.shortname || row.longname || "",
        exchange: row.exchDisp || "",
        type: row.typeDisp || "",
      }));
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(request) {
  if (request.method !== "GET") return methodNotAllowed();
  const url = new URL(request.url);
  const queries = url.searchParams.getAll("q");
  const query = queries[0]?.trim() ?? "";
  if (
    [...url.searchParams.keys()].some((key) => key !== "q") ||
    queries.length !== 1 ||
    query.length < 1 ||
    query.length > 40 ||
    /\p{Cc}/u.test(query)
  ) {
    return json(400, {
      error: "invalid_request",
      message: "Provide one q parameter of 1 to 40 characters.",
    });
  }
  try {
    return json(
      200,
      { results: await searchYahoo(query) },
      {
        "cache-control": "public, max-age=0, must-revalidate",
        "netlify-cdn-cache-control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    );
  } catch (error) {
    if (error?.name === "AbortError")
      return json(504, { error: "upstream_timeout", message: "Symbol search timed out." });
    if (error instanceof TypeError)
      return json(502, { error: "upstream_unavailable", message: "Symbol search is unavailable." });
    if (error?.code === "upstream_throttled")
      return json(503, { error: error.code, message: error.message }, { "retry-after": "60" });
    return json(502, safeFailure(error));
  }
}
