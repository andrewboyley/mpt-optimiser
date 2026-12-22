## Decisions

- **Money.** The planner works in integer minor units per currency (`toMinor`, `fromMinor`, `minorDigits` from `src/fees/money.ts`). A fee quote's `grossCents` field means the order's minor units.
- **Rates.** `fxRates[currency]` is the home value of one unit; the home currency is 1. It is used only to value the whole portfolio, so targets (weights of the total) can be turned into an amount per holding, and to put plan-wide figures and row order on one scale. It never converts a trade, a fee or a total that is shown.
- **Funding.** Every currency is planned on its own: all overweight holdings are sold, and the wallet plus net sale proceeds in that currency fund that currency's buys. A buy draws on wallet cash before sale proceeds.
- **Allocation.** Within one currency, when the money cannot cover every buy, each holding's shortfall is its target minus its current value. The plan lowers every shortfall to one common remaining level (water-filling): the most underweight holdings are filled first, and the level is the smallest one the money allows, fees included. This minimises the sum of squared deviations from target. Within one currency the order of shortfalls is the same in home value, so no FX is needed. The level is found by binary search on minor units, because fees only grow with the amount. A holding whose buy has a fee not below its value is left out, and the level is found again without it. Ticker names and input order play no part; ties are the same holdings with the same shortfall and so get the same amount.
- **Row order.** Sells, then buys sorted by home value, largest first (names break exact ties only).
- **Totals.** Each wallet reports start, sales, sell fees, purchases, buy fees and residual cash, in its own currency. Plan-wide cash figures are in the home currency and are used only for weights and the allocation review.
- **Skipped.** A sell or buy whose fee is not below its value is not planned.
- **Limit note.** When a currency's money cannot reach target the plan lists it, and the review says so in words: "USD buys are limited to the US$200.00 in your USD wallet." It names "wallet and sales" when sale proceeds fund the buys. No note appears when every target is reached.
- **Native currency.** Rows, wallet totals, the sale-proceeds notice, Help and the CSV show amounts in the currency they are paid or received in. The heading of a single-wallet plan names that wallet's currency. Home-currency values stay only in weights, risk and the allocation review, which are shares.
- **UI.** Totals show per wallet when there is more than one.
- **CSV.** `side,ticker,currency,amount,estimated_fee`. Plain numbers.

## Not planned

- The planner does not plan transfers between wallets and does not claim funds can move between broker accounts.
- Some brokers offer in-app conversion between currency accounts (for example EasyEquities' EasyFX, about 1.1–1.3% all-in, subject to the SARB allowance; see `research/easyequities-wallet-transfers.md`). A later change could model it as a transfer with an explicit, user-set cost.

## Risks

- Targets use the latest FX rate to value the whole portfolio; an unfunded currency stays underweight until money is added.
- Buys are sized to the fee estimate; the broker's fee will differ.
