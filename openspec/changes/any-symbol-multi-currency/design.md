## Decisions

- **Provider seam.** The browser calls `/api/history?symbol=`, `/api/search?q=` and `/api/fx?from=&to=`. Everything Yahoo (hosts, `=X` FX symbols, sub-unit codes, `instrumentType`) lives in `netlify/functions/`. Series carry `provider`, `symbol`, `currency`, `exchange`, `type`, `timezone`, `adjustment` (`adjusted-close` or `close`), `retrievedAt`, `observations`.
- **Holding field name.** The stored field stays `ticker` and holds the full symbol; CSV uses the header `symbol`. A rename would touch every consumer for no behaviour.
- **Search rows.** Yahoo search rows have no currency. A row carries `symbol`, `name` (shortname, else longname), `exchange` (exchDisp) and `type` (typeDisp) and shows as `SYMBOL — Name · Exchange · Type`.
- **Metadata at add time.** Adding a holding loads its history (which also fills the cache) and stores the currency, exchange and type from the chart metadata. If that fails the add fails with the history error. A typed symbol and a picked row take the same path.
- **Confirmation.** A chart is accepted when `meta.symbol` equals the request and `currency` and `instrumentType` are present. Exchange is `fullExchangeName` (else `exchangeName`). Sub-unit codes `GBp`, `ZAc`, `ILA` divide by 100 into `GBP`, `ZAR`, `ILS`; the map lives in the adapter. Adjusted close is used when present (it was for every type probed); close is the rare fallback and sets `adjustment: "close"`.
- **Wallets.** `portfolio.wallets: {currency, amount}[]`. `ensureWallets` adds a 0 wallet per held currency. A wallet cannot be removed when it is the last one or its currency is held. Removing a holding keeps its auto wallet.
- **Fees.** `portfolio.fees[currency]` is sparse; a missing entry reads as zeros. The UI lists every currency in use.
- **Money.** `formatMoney(amount, currency)` uses `en-GB` currency mode (`US$`, `JP¥`, so dollars of different countries stay distinct); decimals come from `resolvedOptions().maximumFractionDigits`. Input accepts up to 3 decimals and is checked against the currency's decimals. Amount cap `MAX_AMOUNT = 1e12`.
- **Legacy migration.** One function in `legacy-migration.ts`, the only JSE-aware code, converts an old record or CSV row. Decode runs it when a record has no `wallets`.
- **Interim analysis.** `runAnalysis` stops before any request when the currencies of holdings and wallets differ ("Mixed currencies need the next update"). The single-currency path is unchanged except that the planner receives the currency and the wallet amount as `cashToInvest`.
- **Calendar.** Alignment still needs sessions, so the JSE rule calendar stays in `src/market/calendars/`, renamed at its use site to a neutral interim calendar, and alignment takes `{ calendar }` instead of a market profile. `align-across-markets` deletes it. Single-currency non-ZAR portfolios align on it: sessions nobody priced are dropped as closures when there are two or more holdings. A lone non-calendar instrument fails closed naming the missing date; no second block is added.
- **Deferred.** Planner and fee schedule keep two-decimal cents (a JPY or KWD plan is only exact to two decimals); per-currency minor units arrive with `per-wallet-planner`. `getFx` loads and caches FX but nothing calls it until `align-across-markets`.

## Risks

- The unofficial Yahoo search and chart endpoints can change or throttle; typed symbols still work and errors are mapped, never filled.
- Non-calendar series (crypto, FX, futures) will not align until change 2.
