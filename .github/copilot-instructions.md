# MPT Optimiser

Follow the repository guidance in [AGENTS.md](../AGENTS.md) and use OpenSpec for changes.

- `src/App.svelte` is the browser entry point for holdings, analysis, and trade review. Holdings stay in browser local storage; price history is cached in IndexedDB through `src/history.ts`.
- Keep portfolio calculations in the domain modules (`src/hrp.ts`, `src/trade-plan.ts`) independent of Svelte, storage, and market-data providers.
- `netlify/functions/history.mjs` serves `/api/history`. For changes to retrieval, caching, or freshness, read [the market-data policy](../docs/market-data-policy.md). Requests to this route carry ticker identifiers only.

Use `npm run dev` for UI development and `just dev` for local Netlify function integration. Run `npm run lint`, `npm run format:check`, `npm run check`, `npm run test:unit`, and `npm run build` for web changes. See [browser testing](../docs/browser-testing.md) for offline browser checks; live-provider smoke tests require explicit opt-in.

For the former Python entry points, see the [`archive/legacy-python` branch](https://github.com/andrewboyley/mpt-optimiser/tree/archive/legacy-python).
