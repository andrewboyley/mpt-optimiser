## 1. Portfolio rules (S4)

- [x] 1.1 Wallet entity with id, unique case-insensitive name, fees and holdings; default wallet from `src/defaults.ts`.
- [x] 1.2 Add, edit, remove holdings inside a wallet; refuse a currency mismatch; remove only empty wallets, never the last.
- [x] 1.3 Decode the current shape; chain the earlier JSE migration and the per-currency migration.
- [x] 1.4 CSV `wallet,symbol,currency,value` export; import of it and both earlier formats; unknown wallet names create wallets.

## 2. Planner (S9)

- [x] 2.1 Plan per wallet id toward global targets; a shared symbol is one asset; earlier wallets' buys are visible to later ones.
- [x] 2.2 Group by wallet id, same-currency wallets kept apart; names unused in ordering.

## 3. UI (S6, S10)

- [x] 3.1 Wallet cards replace the wallets, fees and holdings sections; per-card search and add; mismatch offer.
- [x] 3.2 Trade sections headed by wallet name and currency; copy text and CSV carry the wallet.
- [x] 3.3 Browser tests: add in card, mismatch, two ZAR wallets, both migrations, 320px, no external requests.

## 4. Docs and verify

- [x] 4.1 DESIGN.md card pattern, README, Help; `just verify`, `just browser`, `npm run lint:market`.

## 5. Sell rules

- [x] 5.1 Sell only to fund same-wallet buys, most overweight first; note when a holding stays above target.
- [x] 5.2 Drop trades with a fee over 1% of value (`FEE_FLAG_RATIO` in the planner), re-plan, remove the row flag.
