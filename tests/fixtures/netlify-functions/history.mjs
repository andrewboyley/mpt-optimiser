import { JSE_SESSIONS } from "../../../src/jseCalendar.ts";
export const config = { path: "/api/history" };

const validTicker = (symbol) => /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol);

function todayInJohannesburg() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year").value}-${parts.find((part) => part.type === "month").value}-${parts.find((part) => part.type === "day").value}`;
}

export default async function handler(request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol");
  if (request.method !== "GET" || url.searchParams.size !== 1 || !validTicker(symbol))
    return Response.json({ error: "invalid_request" }, { status: 400 });
  if (symbol === "UNKNOWN")
    return Response.json(
      {
        error: "unknown_instrument",
        message: "Yahoo could not provide history for this JSE ticker.",
      },
      { status: 404 },
    );

  const today = todayInJohannesburg();
  const expected = JSE_SESSIONS.filter((date) => date < today);
  const fixtureDates = symbol === "STX40" ? expected.slice(0, -1) : expected;
  const offset = symbol.length;
  const observations = fixtureDates.map((date, index) => ({
    date,
    close:
      100 +
      index * 0.03 +
      Math.sin(index * 0.1 + offset) * 6 +
      Math.cos(index * 0.043 + offset * 2) * 2,
  }));
  return Response.json(
    {
      provider: "yahoo",
      symbol: `${symbol}.JO`,
      currency: "ZAR",
      sourceCurrency: "ZAR",
      timezone: "Africa/Johannesburg",
      adjustment: "adjusted-close",
      retrievedAt: new Date().toISOString(),
      observations,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
