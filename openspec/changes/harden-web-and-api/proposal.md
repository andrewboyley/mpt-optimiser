## Why

An audit against OWASP API Security, ASVS and Netlify guidance found small gaps: raw error text could reach clients, 405 replies lacked `Allow`, upstream redirects were followed, pages lacked isolation headers, and blocked site data left a blank page.

## What Changes

- Functions reply 405 with `Allow: GET`, send `Cross-Origin-Resource-Policy: same-origin`, refuse upstream redirects and show only fixed text for unexpected errors.
- Pages send COOP, CORP and a fuller Permissions-Policy.
- History and FX replies are cached on the CDN for five minutes; throttled replies carry `Retry-After`; search rejects control characters.
- CSP keeps `'unsafe-inline'` for styles only: Vite's dev server (used by `just dev` behind `netlify dev`) injects CSS as `<style>` tags, and the app sets inline widths on bars. Scripts stay strict. A browser test checks both dev and production under the policy. `theme-color` matches the header.
- The client times out price requests with a plain message, an error boundary replaces a blank page, and the charts panel loads on demand.
- CI audits production dependencies; Dependabot is configured.
- The app starts when local storage is blocked and ignores malformed saved UI preferences.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: proxy hardening requirement.

## Impact

`netlify/functions/*.mjs`, `netlify.toml`, `src/portfolio/storage.ts`, `src/App.svelte`, tests. No new dependency.
