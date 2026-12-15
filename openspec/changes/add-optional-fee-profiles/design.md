## Context

The current planner applies a rate and minimum per side. The [fee investigation](../../../docs/2026-12-07-easyequities-fees-research.md) supports a published-tariff ETF estimate but does not establish broker quote parity, all rounding details, or a live tariff feed.

## Goals / Non-Goals

**Goals:** Offer substitutable fee profiles, preserve existing Standard recommendations by default, and show users the cost and projected outcome of the plan.

**Non-goals:** Whole shares, fractional rights, offshore products, recurring account charges, FX, deposits, withdrawals, order execution, automated cost-benefit screening of affordable trades, or an app-wide refactor.

## Decisions

1. **Compose fee profiles at the application boundary.** Use a shared fee interface that takes the side, gross consideration, currency, and instrument context needed to price an order. A profile returns a deterministic estimate in the same currency, or an explicit reason it cannot price the order. Define rounding at the quote boundary and charge nothing for zero gross consideration. The planner consumes the interface; it does not import broker rules. Its buy-sizing search requires gross buy cost plus fees to be nondecreasing as order size rises, including across rounding and tariff boundaries. A profile that cannot meet that contract needs a different sizing method before it can be registered. Use objects to encapsulate profile behavior and retain pure functions for calculations that do not need state.
2. **Version tariff data independently of application code.** Validate a reviewed tariff snapshot before use. Record its source, version and review date, distinguish document and effective dates where known, and display the version used in results. Define a data-only update path and fail closed on an invalid tariff. Do not automatically scrape or infer tariff terms.
3. **Keep the EasyEquities estimate narrow.** Cover standard market orders in one ZAR or TFSA wallet and assume every holding is a qualifying ETF (owner decision, 2026-12-15: no per-holding confirmation); state the assumption in one line. Model brokerage with its per-order minimum, settlement, investor-protection charges and applicable VAT separately. Label rounding assumptions and the estimate's exclusions. Keep the assumption visible so users can switch to Standard.
4. **Show cost alongside the projected allocation.** Use the selected profile to estimate fees and size purchases to fit available cash plus net planned sale proceeds. Show current, target and projected weights, remaining gaps and residual cash. Leave the decision about whether an affordable trade is worth its cost to the user.
5. **Persist the profile locally.** Associate the selection and wallet with the portfolio. Existing records default to Standard; keep the Standard settings even while another profile is selected.

## Risks / Trade-offs

An estimate can differ from an actual broker quote. Unsupported orders or an invalid tariff must produce an actionable explanation rather than a zero charge or fallback. Higher fees can reduce affordable purchases and leave the portfolio further from target.
