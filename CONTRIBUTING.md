# Contributing to MPT Optimiser

Open a GitHub issue for bugs or feature requests. Include the expected behavior
and, for bugs, how to reproduce it with synthetic holdings. Keep broker
statements, account details, and personal portfolio data out of issues and pull
requests. For security issues, follow [SECURITY.md](SECURITY.md).

1. Follow the [quick start](README.md#quick-start) and create a branch.
2. For behavior changes, start with an [OpenSpec change](openspec/changes/)
   describing the intended behavior. Keep portfolio calculations independent
   of the UI, storage, and market-data provider.
3. Run `npm run lint`, `npm run format:check`, `npm run check`,
   `npm run test:unit`, and `npm run build`. For documentation changes, also
   run the [documentation checks](#reproduce-the-documentation-checks). For
   changes to browser behavior, run the relevant [browser tests](README.md#tests) with offline fixtures.
4. Open a pull request describing the change and the checks you ran. Use
   [Conventional Commits](https://www.conventionalcommits.org/) for commit
   messages, for example `fix: preserve cached history after a failed refresh`.

## Documentation

Documentation is part of the change. Update it in the same pull request as the
behavior it describes, and keep each fact in one place.

| Topic                                           | Source of truth                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Required behavior and acceptance scenarios      | [`openspec/specs/`](openspec/specs/) and active changes                         |
| Setup, commands and the documentation index     | [README.md](README.md)                                                          |
| Contribution workflow and documentation process | This file                                                                       |
| Security reporting                              | [SECURITY.md](SECURITY.md)                                                      |
| Agent and Copilot guidance                      | [AGENTS.md](AGENTS.md), [copilot-instructions](.github/copilot-instructions.md) |
| Market-data rules, evidence and provider rights | [`docs/`](docs/)                                                                |
| Browser test procedure                          | [docs/browser-testing.md](docs/browser-testing.md)                              |
| Check commands and CI                           | [`package.json`](package.json) and [CI workflow](.github/workflows/ci.yml)      |

Reviewers check each documentation change for:

- GitHub rendering of Markdown, including tables, and of any Mermaid diagram,
  using the pull request's rendered file view.
- Factual claims: each claim about behavior matches the code or spec, and each
  external claim cites a primary source you opened.
- Data rights: no broker statements or personal data, and no provider data or
  terms reproduced beyond what the source allows.

### Reproduce the documentation checks

Run `npm ci` first. CI runs the same commands.

| Check                             | Command                                                                |
| --------------------------------- | ---------------------------------------------------------------------- |
| Formatting (Oxfmt, includes docs) | `npm run format:check`; fix with `npx oxfmt <file>`                    |
| Local links and anchors (offline) | `scripts/install-lychee.sh` once, then `npm run docs:links`            |
| OpenSpec specs and changes        | `npm run docs:openspec` (set `OPENSPEC_TELEMETRY=0` to skip telemetry) |

The link check is offline and skips external URLs; open cited sources yourself.
Dated research notes in `docs/2026-*.md` are records and are excluded from
formatting.
