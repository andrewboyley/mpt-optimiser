## Why

The published app ships a JSE session table that ends on 31 December 2027. Beyond that date, analysis stops even when price history is available, and adding another exchange requires changing the calendar implementation.

## What Changes

- Generate session dates on demand for a supported exchange and requested date range using a maintained library or service.
- Reuse validated generated sessions when the source is unavailable only if they still cover the requested range and its required preceding session.
- Explain unsupported exchanges and missing coverage without disabling portfolio editing. Keep calendar coverage separate from price and return verification.
- Preserve known JSE closure corrections and prove that the same calendar workflow serves a second exchange. Adding supported markets or updating routine schedule rules should not require edits to portfolio logic.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: Resolve and validate exchange sessions before aligning historical observations.

## Impact

Calendar retrieval, cache, alignment and analysis status will change. Source selection must account for hosting, coverage, update cadence, and usage rights. This change does not add a price provider, FX support, or broker fee rules.
