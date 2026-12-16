## Why

The Svelte web app replaced the Python CLI and Streamlit workflows. Retiring the old entry points will make the supported workflow clear while keeping a recoverable copy of the pre-migration project.

## What Changes

- Preserve pre-migration commit `601db627c766771a2bcb3b373b1b742c48f4b9e3` at `origin/archive/legacy-python` (remote `origin`, ref `refs/heads/archive/legacy-python`). The user explicitly approved the preservation push and exact removal scope before cutover. The pushed SHA and file contents must be verified before deletion.
- **BREAKING**: Remove the Python CLI, Streamlit prototype, notebook, and their legacy-only package, environment and test files from `main`. The exact 11 approved paths are in [design.md](design.md).
- Update `README.md` and `.github/copilot-instructions.md` to describe the supported web workflow. Keep the Python HRP reference tooling, pre-commit tooling, and archived migration artifacts.

## Capabilities

### New Capabilities

- `application-entry-points`: Defines the supported entry point and the preservation gate for retiring the legacy Python application.

### Modified Capabilities

None. The browser portfolio, market data and rebalance requirements are unchanged, including import of legacy ticker-indexed `amount` CSVs.

## Impact

Users running the CLI, Streamlit UI, or notebook will need the preservation branch to continue those workflows. This change calls for no web runtime, Netlify, or production deployment changes. Drafting the proposal does not authorize a push or deletion.
