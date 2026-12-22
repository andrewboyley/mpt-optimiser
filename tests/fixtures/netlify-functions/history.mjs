import { defaultMarket as market } from "../../../src/market/default.ts";
import { isTicker } from "../../../src/market/profile.ts";
import { syntheticSeries } from "../market/synthetic-series.ts";
export const config = { path: "/api/history" };

export default async function handler(request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol");
  if (request.method !== "GET" || url.searchParams.size !== 1 || !isTicker(market, symbol))
    return Response.json({ error: "invalid_request" }, { status: 400 });
  if (symbol === "UNKNOWN")
    return Response.json(
      { error: "unknown_instrument", message: "The provider has no history for this ticker." },
      { status: 404 },
    );
  return Response.json(syntheticSeries(market, symbol, { skipLast: symbol === "STX40" ? 10 : 0 }), {
    headers: { "cache-control": "no-store" },
  });
}
