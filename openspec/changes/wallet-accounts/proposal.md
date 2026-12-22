## Why

A wallet is really a broker account: its cash, its fees and its holdings belong together. Today holdings, wallets and fees are three separate lists keyed by currency, so a holding cannot be tied to a wallet and two accounts in one currency (a ZAR account and a TFSA) cannot exist. This change builds on `any-symbol-multi-currency` and `per-wallet-planner` and supersedes their wallet and fee requirements.

## What Changes

- **BREAKING** A wallet is an account card: id, name, currency, cash to invest, its own buy and sell fee rate and minimum, and its own holdings. The separate fees section, the separate holdings list and the top-level `holdings` and per-currency `fees` go away.
- Wallets are named; several may share a currency. The name defaults to the currency code and is unique, ignoring case. Money never moves between wallets.
- Holdings are added inside a wallet card and belong to it. A symbol whose provider currency differs from the wallet's is refused with an offer to add it to a wallet in that currency. Automatic empty wallets go away.
- HRP target weights are still computed once across every holding in every wallet, in the home currency. Each wallet is then planned separately toward those targets. A symbol held in two wallets is one asset for the weights.
- Trades are grouped by wallet (its id), with the wallet name in the headings and steps per wallet.
- Holdings CSV becomes `wallet,symbol,currency,value`; the two earlier formats still import. Saved records migrate: earlier JSE data, then one wallet per currency.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: wallet accounts, saved shape, migration, CSV, wallet UI.
- `portfolio-rebalancing`: planning per wallet toward global targets, grouping by wallet.

## Impact

`src/portfolio/*`, `src/defaults.ts`, `src/trade-plan.ts`, `src/trade-review.ts`, `src/trade-export.ts`, `src/analysis.ts`, `src/components/` (wallet card replaces Wallets, FeeAssumptions, HoldingsTable usage), `DESIGN.md`, README, Help, tests. No new dependency.
