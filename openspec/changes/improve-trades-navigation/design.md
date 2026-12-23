## Decisions

- Native `<details>` for the totals; a button with `aria-expanded` for folding, so it works with the keyboard and without Carbon's accordion, which would own the heading level.
- Wallet headings stay h4 under the h3 section title, so the outline stays in order.
- No-trade wallets have nothing to fold; their reason stays visible.
- Marking a trade as done is not built: it needs a decision on how a mark survives re-analysis.
- The strip is not sticky, to avoid covering the phone Analyse bar.
