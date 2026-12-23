import { historyMeta } from "./history-meta.mjs";
import { syntheticSessionDates } from "./synthetic-session-dates.mjs";

// Four wallets that mix sells, buys, a skipped trade, a limit note and a wallet with nothing to do.
export const currencies = {
  AAA: "ZAR",
  BBB: "ZAR",
  CCC: "ZAR",
  DDD: "ZAR",
  EEE: "ZAR",
  FFF: "ZAR",
  GGG: "ZAR",
  HHH: "ZAR",
  III: "ZAR",
  AAPL: "USD",
  MSFT: "USD",
  NVDA: "USD",
  KO: "USD",
  "VOD.L": "GBP",
  "BP.L": "GBP",
};
const fees = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };
const costly = { buyFee: 0.5, buyMinimum: 1, sellFee: 0.5, sellMinimum: 1 };
const wallet = (name, currency, amount, holdings, walletFees = fees) => ({
  id: `wallet-${name}`,
  name,
  currency,
  amount,
  fees: walletFees,
  holdings: holdings.map(([ticker, value]) => ({ ticker, value, currency })),
});
export const fourWallets = () => ({
  homeCurrency: "ZAR",
  wallets: [
    wallet("ZAR", "ZAR", 1200, [
      ["AAA", 9000],
      ["BBB", 1500],
      ["CCC", 3000],
      ["DDD", 2000],
      ["EEE", 2500],
      ["FFF", 800],
    ]),
    wallet(
      "TFSA",
      "ZAR",
      500,
      [
        ["GGG", 2500],
        ["HHH", 400],
        ["III", 300],
      ],
      costly,
    ),
    wallet("USD", "USD", 300, [
      ["AAPL", 3000],
      ["MSFT", 200],
      ["NVDA", 100],
      ["KO", 2],
    ]),
    wallet("GBP", "GBP", 0, [
      ["VOD.L", 0],
      ["BP.L", 0],
    ]),
  ],
});

export async function routeApi(route, baseURL, json) {
  const url = new URL(route.request().url());
  if (url.origin !== baseURL) return route.abort();
  if (url.pathname === "/api/search") return json(route, { results: [] });
  if (url.pathname === "/api/fx") {
    const [base, quote] = ["base", "quote"].map((key) =>
      url.searchParams.get(key),
    );
    return json(route, {
      ...historyMeta(`${base}${quote}`, { currency: quote }),
      observations: syntheticSessionDates.map((date, i) => ({
        date,
        close: 18 + (i % 5) / 10,
      })),
    });
  }
  if (url.pathname !== "/api/history") return route.continue();
  const symbol = url.searchParams.get("symbol");
  if (!currencies[symbol]) return route.fulfill({ status: 404, body: "{}" });
  // A different phase and period per symbol keeps every series distinct and not perfectly correlated.
  const n = Object.keys(currencies).indexOf(symbol) + 1;
  return json(route, {
    ...historyMeta(symbol, { currency: currencies[symbol] }),
    observations: syntheticSessionDates.map((date, i) => ({
      date,
      close:
        100 +
        i / 10 +
        5 * Math.sin(i / (3 + n) + n * 1.7) +
        2 * Math.cos(i / (11 - (n % 5)) + n),
    })),
  });
}
