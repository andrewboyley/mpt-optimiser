## Decisions

- **Money.** The planner works in integer minor units per currency (`toMinor`, `fromMinor`, `minorDigits` from `src/fees/money.ts`). A fee quote's `grossCents` field now means the order's minor units.
- **Rates.** `fxRates[currency]` is the home value of one unit; the home currency is 1. Targets come from the total value in home currency, then are converted back to each holding's currency.
- **Funding.** Every currency is planned on its own: all overweight holdings are sold, buys are sized by binary search so cost plus fee stays within that wallet's cash plus its net sales. A buy draws on wallet cash (including converted money) before sale proceeds, as before.
- **Conversion.** Only when allowed. After sells, a currency whose buys cost more than its cash has a shortfall; currencies with spare cash fund it, largest spare first. The row is `{ kind: "convert", from, to, fromAmount, toAmount, rate, fee }`. `rate` is units of `from` per one `to`; `toAmount = floor(fromAmount / rate)`; `fee = round(fromAmount x conversionFeePercent / 100)` is charged on top of `fromAmount` in the `from` wallet. If spare cash is short, the whole spare amount is converted.
- **Totals.** Each wallet reports start, sales, sell fees, purchases, buy fees, converted in and out, conversion fees and residual cash. Plan-wide figures used for weights are in the home currency.
- **Skipped.** A sell whose fee is not below its value is skipped, as before.
- **UI.** The toggle and fee % sit in the Analyse section and are part of the analysis options, not the saved portfolio. Conversion rows sit between sells and buys. With more than one wallet, totals show per wallet.
- **CSV.** `side,ticker,currency,amount,estimated_fee,to_currency,to_amount,rate`; conversion rows use side `convert`. Plain numbers.

## Risks

- Latest-rate conversion is an estimate; the broker's rate and fee will differ.
- Buys are sized in ticker order, so a short wallet fills earlier tickers first.
