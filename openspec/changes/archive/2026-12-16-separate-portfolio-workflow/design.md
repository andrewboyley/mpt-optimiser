## Context

The audited app entry point reads and validates saved records, manages legacy migration and writes, waits for market history, and renders analysis. A rejected stored record or an import completing during analysis exposes where these responsibilities need a clearer owner. Some fixes may already exist in isolated feature work, so implementation starts by checking the actual integration baseline.

## Goals / Non-Goals

**Goals:** Give portfolio state and analysis clear interfaces, preserve browser-local behavior, and make invalid records and superseded runs observable in tests.

**Non-goals:** Changing financial calculations, redesigning the Carbon workspace, replacing market data providers, or adding price-history import.

## Decisions

1. **Encapsulate persistence.** Accept storage through a narrow interface. Decode stored values at the boundary from `unknown`, using the configured instrument rules without coercing identifiers. Keep confirmation in the UI and keep write success and failure explicit. Don't remove or overwrite saved records when validation fails.
2. **Make analysis a use case.** Capture holdings, cash, fee settings, market context and analysis options before waiting for data. Supply history access through an interface and return typed outcomes. Track the active input revision so a previous run cannot repopulate cleared results, including after a failed or stale retry.
3. **Keep review and rendering at the UI boundary.** Carbon views own forms, focus, confirmations and display. Reuse existing domain functions and components. Introduce objects where they encapsulate state or interchangeable behavior; keep stateless finance calculations as functions.
4. **Integrate in order.** Check what Carbon, optional fee profiles and any available verified-market-data commits already provide. Adapt existing modules before extracting replacements; avoid simultaneous edits to fee-panel and persistence wiring. Market-data cache validation belongs to the history path and should be reconciled with existing verification work.

## Risks / Trade-offs

Migration and asynchronous results can appear correct in single-path testing. Verify that failed writes preserve data, that concurrent input changes invalidate in-flight work, and that valid legacy records and normal browser entry points still work.
