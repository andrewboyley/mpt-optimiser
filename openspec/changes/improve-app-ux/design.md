## Decisions

- **Out of date, not cleared.** The lifecycle gains `invalidate()`. A finished result becomes `outdated` and stays; a run in progress or a failure is reset, so a superseded run can never publish. Starting a run clears the flag. The view dims a result with greyscale, not opacity, so text keeps AAA contrast.
- **Measuring currency.** `Portfolio.homeCurrency` already exists and is saved. `setHomeCurrency` accepts only a currency one of the wallets uses. `effectiveHomeCurrency` returns the saved one while a wallet still uses it, else the first wallet's currency. The view passes it as the analysis `homeCurrency`; the analysis is unchanged.
- **Phones.** Under 42rem a fixed bottom bar holds the one visible "Analyse portfolio" button and the holdings count. The in-panel button is hidden there so only one such button is on screen. The page gets bottom padding for the bar plus the safe-area inset. No motion is added.
- **Zero cash.** A wallet that has holdings and cash 0 gets the hint as helper text under its cash field and in its trade group (`TradeReview.cashNotes`). No hint on an empty wallet, so a first visit has no warnings.
- **Wallet heading.** The wallet heading and the wallet line in copied text show whenever the portfolio has more than one wallet, even if one wallet has trades. A single-wallet portfolio keeps its heading-free layout.
- **Add errors.** `addHolding` in the view returns `{ added, error }`; the card shows the error as the Symbol field's invalid text and focuses it. Only a wrong-currency symbol keeps its own notice.
- **Undo.** The notice renders inside the card (after the holdings table). The timer is 15 seconds and stops while the pointer or focus is inside. If focus was inside when it closes, focus goes to the card heading.
- **Import.** `importRows` already replaces holdings only. The view parses first, then asks in a danger `Modal`, then imports and reports "Imported N holdings into the ZAR and USD wallets."
- **Stale wording.** The stale error is "Prices are N days old (last close DATE). Refresh them, or use the old prices anyway." The error type, and so the opt-in, is unchanged.

## Not changed

Planner rules, fee rules, the saved record shape and the history cache.
