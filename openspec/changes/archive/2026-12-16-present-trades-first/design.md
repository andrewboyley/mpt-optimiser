## Context

Chromium walkthroughs on the Carbon baseline found that invalid on-screen cash could still produce a plan from the previous saved value. At 320 px the trade table hid fees and cash impact behind horizontal scrolling. The newer integrated branch already has fee profiles and allocation comparisons, so the implementation should reuse these data and calculations.

## Goals / Non-Goals

**Goals:** Make the trade list the first usable result; preserve exact, comparable amounts on desktop and mobile; prevent displayed and analysed inputs from diverging.

**Non-goals:** Broker connectivity, quantities derived from indicative prices, a new charting library, fee caps, copying or exporting orders, and offline price-history import.

## Decisions

1. **Validate visible inputs before invoking analysis.** Retain the last valid saved values for recovery, but do not substitute them for invalid visible values. Use existing validation and focus the first invalid input. Coordinate with `separate-portfolio-workflow`: this change controls eligibility to start; the workflow change guards asynchronous results once a run has started.
2. **Present orders before the allocation explanation.** Reuse the trade-plan output. Show side, ticker and gross order value immediately; distinguish estimated fee and cash impact. Use a full desktop table and an equivalent responsive layout on narrow screens where required values can be reached without horizontal scrolling. Show any dependency on planned sale proceeds explicitly without implying settlement timing is guaranteed.
3. **Keep supporting results concise.** Show total fees, residual cash and history date near the trades. Keep the allocation comparison available afterwards. Compare before-trade and projected weights on a consistent basis that includes available or residual cash respectively; keep the target identified as the intended asset mix.
4. **Distinguish outcome states.** No trades needed, trade plan unavailable and ready-to-review plans must read differently. If allocation alone is available, label it accordingly and identify the next step for obtaining trades. Do not suggest stale use for an ineligible failure.

## Risks / Trade-offs

Avoid divergent desktop and mobile representations of the same data. Cash changes can move weights even before trades execute; document the comparison basis in context. A lightweight dependency annotation should be based on available funding, not a guess about execution or settlement.
