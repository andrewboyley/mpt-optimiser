## Why

The app only handles JSE tickers in ZAR. Yahoo Finance prices daily history for equities, ETFs, funds, crypto, currencies, indices and futures in many currencies, and the user wants all of them. This is change 1 of 3 (`any-symbol-multi-currency`, then `align-across-markets`, then `per-wallet-planner`) from the confirmed brief.

## What Changes

- **BREAKING** A holding stores the full provider symbol (`NPN.JO`, `AAPL`, `BTC-USD`) with the currency, exchange and type the provider confirmed when it was added. No code outside the provider adapter names a market, currency or provider.
- `/api/history` accepts any symbol, confirms its metadata, normalises sub-unit quotes (ZAc, GBp, ILA) to the major currency and falls back to close when there is no adjusted close.
- New `/api/search` (proxy of Yahoo symbol search, cached one day per query) and `/api/fx` (daily FX series). The browser caches FX like any series.
- Search-as-you-type ticker box (rows `SYMBOL — Name · Exchange · Type`; currency comes from chart metadata when the holding is added); a typed symbol still works when search fails and is validated when added.
- Wallets replace "Cash to invest": one `{ currency, amount }` per currency, default `R0` from `src/defaults.ts`, add/remove, auto 0 wallets for held currencies.
- Fee settings are kept per currency in use (all default 0).
- Amounts are shown through `Intl.NumberFormat` in currency mode; the maximum amount is 1e12 major units.
- One-time legacy migration: saved portfolios and `ticker,value` CSVs are all JSE, so bare tickers get `.JO`, currency ZAR, `cashToInvest` becomes the ZAR wallet and the fee set becomes the ZAR fees. CSV exports `symbol,currency,value`.
- Interim: analysis runs only when all holdings and wallets share one currency; otherwise it stops with "Mixed currencies need the next update".
- Generic wording in `index.html` and the README. `lint:market` forbids `ZAR`, `JSE`, `.JO`, `Johannesburg`, `JNB`, `ZAc` and `yahoo` outside `src/defaults.ts`, the legacy migration, the provider adapter and, until `align-across-markets`, the interim calendar.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: any symbol, symbol search, FX series, interim calendar.
- `local-portfolio`: wallets, fees per currency, CSV, legacy migration, symbol search entry.
- `portfolio-rebalancing`: single-currency interim analysis, currency-aware amounts.
- `application-entry-points`: generic wording and market-literal lint.

## Impact

`netlify/functions/{history,search,fx}.mjs`, `src/market/*`, `src/history.ts`, `src/portfolio/*`, `src/fees/*`, `src/analysis.ts`, `src/alignment.ts`, `src/trade-plan.ts`, `src/components/*`, `src/App.svelte`, `src/defaults.ts`, `scripts/market-literals.json`, tests, docs, `index.html`, `README.md`. No new dependency.
