## Context

The migration left the Python CLI and prototypes on `main` pending a separate cutover. The 11 tracked paths below matched pre-migration commit `601db627c766771a2bcb3b373b1b742c48f4b9e3` when scoped. Repeat that check at cutover against the actual tree being retired. A request to retire the application is on record; the exact scope and preservation destination have not been approved.

## Goals / Non-Goals

- **Goals:** Preserve a runnable source snapshot in Git, retire only the approved paths, and point users and contributors to the web workflow.
- **Non-goals:** Web runtime changes, deployment changes, removal of all Python tooling, local data cleanup, or changes to archived migration artifacts.

## Decisions

### Preserve the existing pre-migration commit

The approved destination is remote `origin`, branch `refs/heads/archive/legacy-python` (`origin/archive/legacy-python`), at source commit `601db627c766771a2bcb3b373b1b742c48f4b9e3`. A named remote branch makes the original project discoverable without reconstructing a snapshot from individual files. Using current `main` as the preservation source would also include the web migration.

Obtain explicit approval for the source SHA, remote and URL, destination branch, and exact deletion list before any push or deletion. Verify the approved target has not changed. If the remote branch is absent, publish only the approved ref without forcing an overwrite; if it already points at the approved SHA, reuse it. Stop if it points elsewhere.

### Retire only these tracked paths

Approved, relative to the repository root:

1. `main.py`
2. `old/mpt.ipynb`
3. `old/ui.py`
4. `portfolio/__init__.py`
5. `portfolio/portfolio.py`
6. `portfolio/setup.py`
7. `portfolio/ticker.py`
8. `environment.yml`
9. `requirements.txt`
10. `tests/context.py`
11. `tests/test_basic.py`

Keep `tests/hrp_reference.py`, `tests/hrp_reference.json`, and `tests/README-hrp.md`; the web HRP tests consume the fixture and the generator has independent pinned dependencies. Keep `requirements-dev.txt` and `.pre-commit-config.yaml` for the web hooks, plus the current web tests, fixtures and CI. Preserve legacy CSV import compatibility. Delete explicit files, leaving ignored or untracked local data alone.

### Keep active guidance current

Update `README.md` to describe the supported web workflow and link to the verified archive branch. Replace obsolete Streamlit instructions in `.github/copilot-instructions.md` with Svelte/Netlify development and verification guidance. Leave archived migration artifacts and historical research in place.

## Risks / Trade-offs

- Wrong ref, wrong SHA, or a file changed since the proposed snapshot → stop before deleting anything and resolve the mismatch with the user.
- A blanket Python cleanup could remove active web-development support → audit the staged deletion list against the 11 approved paths.

## Migration Plan

1. Obtain explicit approval. Record the pre-cutover commit and confirm the scoped paths are tracked and clean in the index and worktree. Confirm all 11 paths exist in the approved source and pre-cutover trees and match.
2. Publish or reuse the approved branch. Read it back with `git ls-remote --exit-code --heads origin refs/heads/archive/legacy-python` and require the returned ref and full SHA to match exactly. Compare the remote-reported SHA with the pre-cutover commit using `git diff --exit-code <remote-sha> <pre-cutover-commit> -- <11 approved paths>`. Recheck the scoped working paths before removal.
3. Remove the approved paths and update the two active guidance files. Run the offline web checks and audit the staged diff. If the cutover needs to be undone after commit, revert the retirement commit; keep the preservation branch available.
