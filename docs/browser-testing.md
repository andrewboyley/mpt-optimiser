# Browser testing

## Repeatable offline end-to-end test

`npm run test:playwright` exercises an actual portfolio analysis in Chromium with
a synthetic response with invented prices on weekdays.
The test fixes browser time, opts into stale history for the fixture's last
session, checks the aligned window, and reruns analysis to prove IndexedDB
avoids a second request. Playwright intercepts `/api/history`; it aborts and
asserts against every external-origin request. The test cannot contact Yahoo.

Start Vite on the CI port, then run the suite:

```sh
npm run dev -- --host 127.0.0.1 --port 4179 --strictPort
npm run test:playwright
```

CI installs Playwright Chromium, starts this Vite server, and runs the suite in
the same step as `test:portfolio`. Locally, the test uses Playwright's browser
when installed and falls back to system `chromium`.

`npm run test:ui` runs against the same Vite server and checks the Carbon
workspace at 320, 390 and 1440px: validation, loading, stale and result states,
keyboard order, focus ring, reduced motion, bundled fonts and zero external
requests. Set `SHOTS_DIR` to save screenshots.

## Exploratory browser discovery

Use `agent-browser` to inspect the local UI and discover accessible controls;
translate a confirmed flow into a repeatable Playwright test rather than
keeping exploratory browser steps as the regression suite.

```sh
export SESSION="$(npm exec --yes --package=agent-browser@0.45.0 -- agent-browser session id --scope worktree --prefix mpt)"
npm exec --yes --package=agent-browser@0.45.0 -- agent-browser --session "$SESSION" open http://127.0.0.1:4179/
npm exec --yes --package=agent-browser@0.45.0 -- agent-browser --session "$SESSION" snapshot -i
```

The symbol, value, wallet name, cash and fee field labels and the add/analyse controls were
discovered with this flow and used as semantic Playwright locators in
`tests/playwright-e2e.mjs`. Exploratory browsing is local only; do not submit a
live market-data request unless explicitly opting into the recipe below.

## Optional live-provider smoke (explicit opt-in only)

This is not part of CI or any standard test command. Use it only when a
human explicitly wants one live Yahoo request. It invokes the same on-demand
Netlify function as production; Yahoo's unofficial endpoint and terms remain
separate risks.

1. Start `netlify dev --port 8888 --target-port 4179
   --command "npm run dev -- --host 127.0.0.1 --port 4179 --strictPort"`.
2. Open the local app and inspect the browser Network panel.
3. Add **one** symbol and run analysis once. Confirm exactly one
   `/api/history?symbol=...` request; the function makes one fixed Yahoo
   request for that valid request.
4. Run analysis again without refreshing. Confirm there is no additional
   `/api/history` request: the fresh browser IndexedDB series is reused.
5. Stop the server and record the symbol, request count, and effective date.
   Do not repeat or expand the live request to explore other tickers.

`npm run test:wallets` covers wallet cards: adding a holding inside a card, a
currency mismatch offering a USD wallet, two ZAR wallets with separate trade
groups, per-wallet fees, crypto refused as a wallet and both migrations (the
earlier JSE record and the per-currency record), at 320, 390 and 1440px. Holdings added in the browser
suites are looked up through a stubbed `/api/history`, so each suite answers with
the currency its symbol reports (`tests/fixtures/history-meta.mjs`).

The local Netlify route smoke in `tests/rebalance-browser.mjs` uses malformed
input (`../NPN`) and proves the production handler rejects it before Yahoo
traffic. `tests/history-browser.html` checks stale alignment with the same
weekday dates and synthetic prices at the fixed 2026-12-08 analysis date.
Neither check makes a live provider request.
