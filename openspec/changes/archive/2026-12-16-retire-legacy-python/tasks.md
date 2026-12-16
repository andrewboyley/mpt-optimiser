## 1. Preserve the legacy application

- [x] 1.1 Record explicit approval of the preservation commit, remote branch, and exact 11 removal paths in the design.
- [x] 1.2 Verify `origin` advertises `refs/heads/archive/legacy-python` at `601db627c766771a2bcb3b373b1b742c48f4b9e3` and all 11 paths match the pre-cutover tree before deleting anything.

## 2. Retire the legacy application

- [x] 2.1 Remove exactly the 11 approved tracked files. Retain Python HRP reference support, pre-commit tooling, and browser CSV compatibility.
- [x] 2.2 Update `README.md` and `.github/copilot-instructions.md` to document the supported web workflow and verified archive. Keep archived migration artifacts intact.

## 3. Verify the cutover

- [x] 3.1 Verify the exact removal scope, review the documentation diff, and run strict OpenSpec validation.
- [x] 3.2 Run npm lint, format check, typecheck, unit tests, and build. All five passed on the final working tree; 22 unit tests passed. The initial format check flagged `tests/rebalance-browser.html`; the separately handled formatting fix was present on the passing rerun.
