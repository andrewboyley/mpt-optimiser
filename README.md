<h1 align="center">MPT Optimiser</h1>

<p align="center">A browser-based portfolio optimiser. See how to rebalance a portfolio across markets and currencies, and what the trades could cost.</p>

<p align="center">
  <a href="https://github.com/andrewboyley/mpt-optimiser/actions/workflows/ci.yml"><img src="https://github.com/andrewboyley/mpt-optimiser/actions/workflows/ci.yml/badge.svg?branch=main" alt="GitHub Actions CI status on main"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Svelte-5-ff3e00?logo=svelte&logoColor=white" alt="Svelte 5">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/runs%20in-your%20browser-24a148" alt="Runs in your browser">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#portfolio-workflow">Portfolio workflow</a> ·
  <a href="#development">Development</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <img src="docs/images/demo.gif" width="720" alt="A looping demo: the proposed trades for four wallets, then the app with a cash balance in each wallet, a press on Analyse, the sell and buy steps for each wallet, and the end card.">
</p>

> [!NOTE]
> Estimates only. The app never places orders and gives no investment advice.

## Features

| Feature                       | What you get                                                                                                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Symbol search**             | Type a company name or symbol, typos included, and pick from Yahoo's matches across every exchange, each with its name, exchange and type. If search is down, type the full symbol.                                                             |
| **Holdings in your browser**  | Add any symbol Yahoo Finance prices daily (a share, ETF, fund, crypto pair, index or future) with its value, or import a `wallet,symbol,currency,value` CSV. Decimal commas such as `1234,50` work. Nothing but the symbol leaves your browser. |
| **Risk-based target weights** | Hierarchical risk parity (HRP) spreads money so calmer, less related holdings get more. No return forecasts.                                                                                                                                    |
| **Wallets**                   | One card per account, each with its own currency, cash, fees and holdings. Several wallets can share a currency. Money never moves between wallets.                                                                                             |
| **Fee-aware trades**          | Buys and sells to reach the target, using each wallet's fee rates and minimums. A trade whose fee is over 1% of its value is skipped.                                                                                                           |
| **Readable trade table**      | Each row shows weight now → after trades with a target marker, and a signed amount with an arrow. Totals reconcile on screen.                                                                                                                   |
| **Charts**                    | Price history rebased to 100, rolling volatility, weights before and after, a correlation heatmap with its grouping tree, and risk share.                                                                                                       |
| **Risk review**               | Each holding's share of risk and pairs that move almost together (correlation 0.80 or more).                                                                                                                                                    |
| **Visual help page**          | Interactive graphics explain diversification, correlation and how HRP splits weight, using a made-up example.                                                                                                                                   |
| **Offline-friendly history**  | Price history is cached in IndexedDB; refresh only when you ask.                                                                                                                                                                                |
| **Copy and export**           | Copy the trade list or download it as CSV to place orders yourself at your broker.                                                                                                                                                              |
| **Accessible**                | Keyboard readouts on charts, a text table behind every graphic, 44px touch targets, and layouts that fit 320px.                                                                                                                                 |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/search.png" alt="Symbol search: typing apple lists AAPL on NasdaqGS, APC.DE on XETRA and AAPL.MX on Mexico, each with its name and type."></td>
    <td width="50%"><img src="docs/images/trades.png" alt="Proposed trades for a wallet: a one-line summary of sales, purchases, fees and cash left, then numbered sell and buy steps with weight bars and amounts."></td>
  </tr>
  <tr>
    <td align="center">Search by name or symbol, on any exchange</td>
    <td align="center">Trades in order, per wallet</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/chart-correlation.png" alt="Correlation heatmap with a diverging blue and pink scale and a ranked list of the closest pairs."></td>
    <td width="50%"><img src="docs/images/chart-weights.png" alt="Target weights: a bar for each holding's weight now and a blue bar for its target, with the change in points."></td>
  </tr>
  <tr>
    <td align="center">Correlation, grouped as HRP sees it</td>
    <td align="center">Target weights against today</td>
  </tr>
  <tr>
    <td><img src="docs/images/chart-prices.png" alt="Price history of six holdings rebased to 100."></td>
    <td><img src="docs/images/help.png" alt="Help page with a four-step strip and an interactive diversification chart."></td>
  </tr>
  <tr>
    <td align="center">Price history, rebased to 100</td>
    <td align="center">Help page with interactive graphics</td>
  </tr>
</table>

Screenshots use synthetic prices and illustrative search results. Regenerate them with
`node scripts/readme-screenshots.mjs` against a running dev server.
Rebuild the demo GIF with `node scripts/demo-capture.mjs` against a running dev server, then `just demo`.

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

1. **Add your holdings.** Enter a symbol and its current value. The app
   looks the symbol up and keeps the currency, exchange and type the provider
   reports. Or import a `wallet,symbol,currency,value` CSV (the earlier
   `symbol,currency,value` and `ticker,value` formats still work; the last is
   read as JSE data, for example `NPN` becomes `NPN.JO` in ZAR). Exports use
   `wallet,symbol,currency,value`; cash and fees are not in the CSV.
2. **Set up each wallet.** A wallet is like a broker account: one card with its
   name, currency, the cash you plan to invest before any sale proceeds, its own
   buy and sell fee rates and per-trade minimums, and its own holdings. Add a
   holding inside the card it belongs to. A symbol in another currency is
   refused with an offer to add it to a wallet in that currency. Several
   wallets can share a currency, such as ZAR and TFSA, and money never moves
   between them. Fees default to 0, so enter your own to include costs.
   Estimates use your inputs and may differ from transaction-level broker
   charges.
3. **Review the rebalance.** The app calculates hierarchical risk parity
   (HRP) target weights in your browser and estimates buys, sells, fees and
   remaining cash. Trades are for manual review; the app never places orders.

The app keeps one portfolio in your browser. Only the search text, the
symbol, or a currency pair leaves it; holding values, wallets, cash and fees
stay in your browser. History is cached in IndexedDB. Refresh is user-initiated, and a
one-year analysis window requires explicit opt-in. Target weights come from all
holdings in all wallets together, valued in your home currency; each wallet is
then planned on its own, with only its cash and its own sales. The app does not
model withdrawals or transfers between wallets.

### How data flows

```mermaid
flowchart TB
    accTitle: Portfolio rebalance data flow
    accDescr: Three Netlify functions ask Yahoo Finance on the browser's behalf. Search gets only the typed text, history gets only the symbol, and exchange rates get only the currency pair. Holdings, wallets, cash, fees, cached prices and every calculation stay in the browser.

    yahoo["Yahoo Finance"]
    subgraph netlify["Netlify functions"]
        direction LR
        apiSearch["/api/search<br/>gets only the typed text"]
        apiHistory["/api/history<br/>gets only the symbol"]
        apiFx["/api/fx<br/>gets only the currency pair"]
    end
    subgraph browser["Your browser"]
        search["Symbol search"]
        prices["Price history and exchange rates"]
        cache[("IndexedDB cache")]
        wallets[("Wallets: holdings, cash, fees")]
        weights["HRP target weights across all wallets"]
        plan["Trades planned per wallet"]
        search -->|Picked symbol| wallets
        prices <--> cache
        wallets --> weights
        prices --> weights
        weights --> plan
    end
    yahoo <--> apiSearch
    yahoo <--> apiHistory
    yahoo <--> apiFx
    apiSearch <--> search
    apiHistory <--> prices
    apiFx <--> prices
```

### Market data status

Ticker search as you type uses `/api/search`, a cached Yahoo symbol search.
Typing a symbol still works when search is unavailable.

The Netlify endpoint confirms the symbol, currency and instrument type in
Yahoo's chart metadata, converts pence-style sub-unit quotes to the major
currency, and uses adjusted closes (plain closes, labelled unadjusted, when a
symbol has none). A valid symbol does not guarantee broker eligibility. Complete session coverage alone does not verify returns.
The [verification report](docs/market-data-verification.md) records an NPN
dividend-adjustment discrepancy and the independent evidence needed before a
private pilot. Yahoo usage rights and separate approval for publication remain
open.

## Development

The Svelte and TypeScript frontend builds to `dist/`. Portfolio calculations
run in the browser; the Netlify function handles market-data requests.

```sh
npm run verify
```

The [`Justfile`](Justfile) wraps the common commands: `just install`, `just dev`,
`just verify`, `just browser` and `just openspec`. To install the hooks that
lint and format-check staged JavaScript, TypeScript and Svelte files:

```sh
python -m pip install -r requirements-dev.txt
pre-commit install
```

### Tests

```sh
npm run test:unit
npm run test:browser
```

`test:browser` starts Vite on a free port, sets `PLAYWRIGHT_BASE_URL`, runs every
browser suite and stops the server. Run a single suite with its `test:*` script
against a running dev server.

The portfolio, history and rebalance runners require `chromium` on `PATH`.
Playwright uses its installed Chromium or falls back to system Chromium.
These suites use captured session dates or synthetic fixtures without querying
live market data. See the [CI workflow](.github/workflows/ci.yml) for the runner
setup.

## Documentation

| Topic                                     | Reference                                                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Alignment, cache freshness and stale data | [Market-data policy](docs/market-data-policy.md)                                                                                       |
| Data accuracy and provider usage rights   | [Verification report](docs/market-data-verification.md) · [Yahoo and Netlify policy](docs/2026-12-04-yahoo-netlify-function-policy.md) |
| Fee scope and published charges           | [EasyEquities fee research](docs/2026-12-04-easyequities-fees-scope-research.md)                                                       |
| Browser tests and live smoke procedure    | [Browser testing guide](docs/browser-testing.md)                                                                                       |
| Independent optimiser comparison          | [Python HRP reference](tests/README-hrp.md)                                                                                            |

## Contributing and license

See the [contribution guide](CONTRIBUTING.md) to open an issue or propose a
change. Report vulnerabilities privately using the [security policy](SECURITY.md).
The project's own code is licensed under the [MIT License](LICENSE). That license
does not grant rights to redistribute third-party market data.
