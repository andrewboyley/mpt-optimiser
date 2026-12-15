# Agent rules

Standing rules for every agent task in this repo.

- Work in worktrees under `~/Projects/.worktrees`, created with worktrunk. Never keep work in `/tmp`.  Project hooks live in `.config/wt.toml` (install on create, `npm run verify` before merge).
- Use agent-browser for interactive web analysis. Use Playwright for deterministic tests.
- Prefer existing libraries and tools, even if that adds a dependency.
- No market, broker or currency-specific code in shared modules. JSE/ZAR stays the default config. `npm run lint:market` enforces this.
- No walls of text in the app or docs. Remove UI that is not needed.
- UI is Carbon v11 Gray 10, as described in [DESIGN.md](../DESIGN.md).
- EasyEquities assumes every holding is a qualifying ETF.
- No push, deploy or live provider calls without approval.
- README is web-app focused.
- Before finishing, run `just verify` and, for browser changes, `just browser`.
