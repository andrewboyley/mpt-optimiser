<h1 align="center">MPT Optimiser</h1>

<p align="center">A browser-based portfolio optimiser for South African investors. See how to rebalance your JSE holdings and what the trades could cost.</p>

<p align="center">
  <a href="https://github.com/andrewboyley/mpt-optimiser/actions/workflows/ci.yml"><img src="https://github.com/andrewboyley/mpt-optimiser/actions/workflows/ci.yml/badge.svg?branch=main" alt="GitHub Actions CI status on main"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#portfolio-workflow">Portfolio workflow</a> ·
  <a href="#development">Development</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

## Quick start

Requires npm and Node.js 22.12+ on the 22.x line, or Node.js 24+.

```sh
git clone https://github.com/andrewboyley/mpt-optimiser.git
cd mpt-optimiser
npm ci
npm run dev
```

Open the URL printed by Vite to manage holdings in this local preview.
The Vite server does not serve `/api/history`. To try the full rebalance
workflow offline with synthetic market data, put `chromium` and Netlify CLI
26.2.0 on your `PATH`, then run `npm run test:rebalance`. The
[browser testing guide](docs/browser-testing.md) also covers the separate
opt-in live-provider check.

## Portfolio workflow

1. **Add your JSE holdings.** Enter a ticker and its current value in ZAR, or
   import a `ticker,value` CSV. The legacy ticker-indexed `amount` format is
   also accepted; exports use `ticker,value`.
2. **Set cash and fees.** Enter the cash you plan to invest before any sale
   proceeds, plus your buy and sell fee rates and per-trade minimums. Fee
   fields start blank. Estimates use your inputs and may differ from
   transaction-level EasyEquities charges.
3. **Review the rebalance.** The app calculates hierarchical risk parity
   (HRP) target weights in your browser and estimates buys, sells, fees and
   remaining cash. Trades are for manual review; the app never places orders.

The app keeps one ZAR portfolio in your browser. Only the ticker is sent in a
market-history request; holding values, available cash, and fees stay in your
browser. History is cached in IndexedDB. Refresh is user-initiated, and a
one-year analysis window requires explicit opt-in. The app does not model
broker accounts, withdrawals or FX.

### How data flows

```mermaid
flowchart TD
    accTitle: Portfolio rebalance data flow
    accDescr: The browser sends only the ticker to Netlify for Yahoo Finance price history. Holdings, cash, fees, the history cache and the rebalance calculations stay in the browser.

    subgraph browser["Browser"]
        portfolio["Holdings, cash and fees"]
        history["Price history"]
        cache[("IndexedDB cache")]
        optimise["HRP and fee-aware trade estimates"]
        trades["Target weights, trades, fees and cash left"]

        history <-->|Cached history| cache
        portfolio --> optimise
        history --> optimise
        optimise --> trades
    end

    history -->|Ticker only| netlify["Netlify /api/history"]
    netlify -->|Price history| history
    yahoo["Yahoo Finance"] -->|Adjusted closes| netlify
```

### Market data status

The Netlify endpoint validates JSE instrument identity, currency and timezone,
then uses Yahoo Finance adjusted closes. A valid ticker does not guarantee
broker eligibility. Complete session coverage alone does not verify returns.
The [verification report](docs/market-data-verification.md) records an NPN
dividend-adjustment discrepancy and the independent evidence needed before a
private pilot. Yahoo usage rights and separate approval for publication remain
open.

## Development

The Svelte and TypeScript frontend builds to `dist/`. Portfolio calculations
run in the browser; the Netlify function handles market-data requests.

```sh
npm run lint
npm run format:check
npm run check
npm run build
```

The [`Justfile`](Justfile) also provides `just dev`, `just lint`,
`just format-check`, `just check`, and `just build`. To install the hooks that
lint and format-check staged JavaScript, TypeScript and Svelte files:

```sh
python -m pip install -r requirements-dev.txt
pre-commit install
```

### Tests

```sh
npm run test:unit
npm run test:history
npm run test:rebalance
```

For the portfolio and Playwright browser checks, start Vite in one terminal:

```sh
npm run dev -- --host 127.0.0.1 --port 4179 --strictPort
```

Then run these in another:

```sh
npm run test:portfolio
npm run test:playwright
```

The portfolio, history and rebalance runners require `chromium` on `PATH`.
Playwright uses its installed Chromium or falls back to system Chromium.
These suites use captured session dates or synthetic fixtures without querying
live market data. See the [CI workflow](.github/workflows/ci.yml) for the runner
setup.

## Documentation

| Topic                                            | Reference                                                                                                                              |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Session calendar, cache freshness and stale data | [Market-data policy](docs/market-data-policy.md)                                                                                       |
| Data accuracy and provider usage rights          | [Verification report](docs/market-data-verification.md) · [Yahoo and Netlify policy](docs/2026-12-04-yahoo-netlify-function-policy.md) |
| Fee scope and published charges                  | [EasyEquities fee research](docs/2026-12-04-easyequities-fees-scope-research.md)                                                       |
| Browser tests and live smoke procedure           | [Browser testing guide](docs/browser-testing.md)                                                                                       |
| Independent optimiser comparison                 | [Python HRP reference](tests/README-hrp.md)                                                                                            |

## Contributing and license

See the [contribution guide](CONTRIBUTING.md) to open an issue or propose a
change. Report vulnerabilities privately using the [security policy](SECURITY.md).
The project's own code is licensed under the [MIT License](LICENSE). That license
does not grant rights to redistribute third-party market data.
