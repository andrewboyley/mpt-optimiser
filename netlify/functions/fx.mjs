import { failureResponse, fetchYahooHistory, json } from "./history.mjs";

export const config = {
  path: "/api/fx",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

const isCurrency = (value) => /^[A-Z]{3}$/.test(value ?? "");

export default async function handler(request) {
  if (request.method !== "GET")
    return json(405, { error: "method_not_allowed", message: "Use GET." });
  const params = new URL(request.url).searchParams;
  const base = params.get("base");
  const quote = params.get("quote");
  if (params.size !== 2 || !isCurrency(base) || !isCurrency(quote))
    return json(400, {
      error: "invalid_request",
      message: "Provide base and quote as three-letter currency codes and nothing else.",
    });
  try {
    // Yahoo names a pair BASEQUOTE=X; callers only see the pair.
    const series = await fetchYahooHistory(`${base}${quote}=X`);
    return json(200, { ...series, symbol: `${base}${quote}` });
  } catch (error) {
    return failureResponse(error);
  }
}
