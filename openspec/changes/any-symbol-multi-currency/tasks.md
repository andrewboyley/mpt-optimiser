## 1. Provider adapter

- [ ] 1.1 `/api/history`: any symbol, metadata confirmation, sub-unit normalisation, close fallback, error mapping.
- [x] 1.2 `/api/search`: query to rows, one-day cache headers, errors.
- [ ] 1.3 `/api/fx`: pair to series.

## 2. Browser data

- [ ] 2.1 Symbol and series rules without a market profile.
- [ ] 2.2 History and FX loading with a cache key per full symbol.
- [x] 2.3 Search client.

## 3. Money and portfolio

- [ ] 3.1 Currency-aware money formatting.
- [ ] 3.2 Holdings with currency; wallets; auto wallets; fees per currency.
- [ ] 3.3 Legacy migration (saved record, CSV); `symbol,currency,value` CSV.

## 4. Analysis

- [ ] 4.1 Interim mixed-currency block; planner and fees take the currency.
- [ ] 4.2 Alignment takes the interim calendar.

## 5. UI

- [x] 5.1 Search-as-you-type ticker box; add loads metadata. (box done here; metadata on add is the core worker)
- [ ] 5.2 Wallets list, fees per currency, currency in tables and results.
- [ ] 5.3 Generic wording in the page and README.

## 6. Verify

- [ ] 6.1 Extend `lint:market`.
- [ ] 6.2 Browser suites: search and add, wallets, legacy migration, 320px, no external requests.
- [ ] 6.3 Update docs; run `just verify` and `just browser`.
