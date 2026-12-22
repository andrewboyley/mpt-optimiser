# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Retail investors who hold shares, ETFs and other instruments at a broker, in one or more currencies. They open the app now and then to rebalance, read the proposed trades, and place the orders themselves at their broker.

## Product Purpose

Shows how to rebalance a portfolio across markets and currencies and what the trades could cost. Success is a user who leaves with a trade list they understand and trust enough to act on.

## Positioning

- Runs in the browser with no account. Holdings stay local; only tickers leave the browser.
- Target weights come from hierarchical risk parity (HRP), not return forecasts.
- Trade costs use the user's own fee rates and minimums, not shipped tariffs.
- Estimates only: it never places orders and gives no investment advice.

## Operating Context

Occasional rebalancing sessions on desktop or phone. Inputs are typed holdings or a `ticker,value` CSV; outputs are copied or exported as CSV and placed at the broker by hand. Price history comes from Yahoo via a Netlify function and is cached in IndexedDB.

## Capabilities and Constraints

- Holdings editor, CSV import and export, HRP optimisation, fee-aware trades, charts (rebased prices, volatility, weights, correlation heatmap with grouping tree, risk share), a risk review and a visual Help page at `#/help`.
- Shared code stays market-, broker- and currency-neutral; the only default is the empty ZAR wallet in `src/defaults.ts`.
- No remote fonts, icons or scripts. No walls of text in the app.
- Public live site: https://mptopt.netlify.app/

## Brand Commitments

Name: MPT Optimiser. The existing UI is Carbon v11 Gray 10, recorded in `DESIGN.md`.

## Evidence on Hand

README screenshots in `docs/images/` use synthetic prices. There are no testimonials, user numbers or performance claims; don't invent any.

## Product Principles

1. The user's data stays theirs: local by default, nothing sent but tickers.
2. Explain, don't advise: show the reasoning and the costs, and leave the decision to the user.
3. Every number on screen reconciles and can be read as text.
4. Use the user's own inputs (fees, holdings) over assumptions that go stale.

## Accessibility & Inclusion

WCAG 2.2 AAA text contrast (7:1; 4.5:1 for large text), and AA for everything else. Charts are usable by keyboard and have a text table behind each one. Touch targets are 44px, layouts fit 320px wide, and colour is never the only signal.
