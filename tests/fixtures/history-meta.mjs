/** Provider metadata for a stubbed /api/history answer; the symbol is whatever was requested. */
export const historyMeta = (
  symbol,
  { currency = "ZAR", exchange = "Test Exchange", type = "EQUITY" } = {},
) => ({
  provider: "yahoo",
  symbol,
  currency,
  exchange,
  type,
  timezone: "Africa/Johannesburg",
  unadjusted: false,
  retrievedAt: "2026-12-08T10:00:00.000Z",
});
