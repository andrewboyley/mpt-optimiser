## Why

The app uses Hierarchical Risk Parity, which most users have not met. A short, visual Help page explains the idea without long text.

## What Changes

- Add a Help page at `#/help`, linked from the header, with graphics for diversification, correlation grouping, the cluster tree, the weight split and the weights-to-trades flow.
- Compute the graphics from a built-in example portfolio by calling the same `optimiseHrp` code the app uses.
- Keep the workspace mounted while Help is open, so typed and saved holdings and any running analysis survive.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-entry-points`: Add a Help page reachable from the header.

## Impact

`src/App.svelte`, new `src/components/Help*.svelte`, `src/help-*.ts`, and `src/hrp.ts` (an added `hrpDetails` export that exposes the order, joins and splits; allocation is unchanged). No new dependency and no remote assets.
