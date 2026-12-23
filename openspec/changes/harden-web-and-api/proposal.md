## Why

An audit against OWASP API Security, ASVS and Netlify guidance found small gaps: raw error text could reach clients, 405 replies lacked `Allow`, upstream redirects were followed, pages lacked isolation headers, and blocked site data left a blank page.

## What Changes

- Functions reply 405 with `Allow: GET`, send `Cross-Origin-Resource-Policy: same-origin`, refuse upstream redirects and show only fixed text for unexpected errors.
- Pages send COOP, CORP and a fuller Permissions-Policy.
- The app starts when local storage is blocked and ignores malformed saved UI preferences.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `market-data-history`: proxy hardening requirement.

## Impact

`netlify/functions/*.mjs`, `netlify.toml`, `src/portfolio/storage.ts`, `src/App.svelte`, tests. No new dependency.
