## Why

Portfolio storage, validation, asynchronous analysis and view state have shared an app entry point. The architecture audit found concrete consequences: malformed saved holdings can enter the workflow, and an analysis can return after its input portfolio has changed.

## What Changes

- Give portfolio record validation and browser persistence a focused owner.
- Run analysis against a single snapshot and publish results only while that snapshot is current.
- Keep Carbon views focused on interaction and rendering. Expose actionable analysis outcomes without matching display text.
- Reuse modules that already meet these responsibilities on the integration branch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-portfolio`: Validate saved records before use and preserve existing local data and confirmation behavior.
- `portfolio-rebalancing`: Bind results and retry decisions to the inputs of a single analysis run.

## Impact

Portfolio persistence, analysis orchestration, and UI wiring. Allocation and trade mathematics, fee policy and calendar rules retain their own responsibilities.
