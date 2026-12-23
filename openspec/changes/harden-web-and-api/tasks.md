## 1. API

- [x] 1.1 405 with `Allow: GET`, CORP, no upstream redirects, generic text for unexpected errors.

## 2. Headers

- [x] 2.1 COOP, CORP and a fuller Permissions-Policy in `netlify.toml`, with a test.

## 3. Client

- [x] 3.1 Start with blocked local storage; ignore malformed collapsed-card preference.

## 3b. Remaining audit items

- [x] CDN cache, Retry-After, control characters, client timeout, CSP checked in dev and production, theme-color, error boundary, charts split, CI audit, Dependabot.

## 4. Verify

- [x] 4.1 `just verify` and `just browser` pass.
