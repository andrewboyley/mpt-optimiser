## Decisions

- One shared `methodNotAllowed` and `safeFailure` in `history.mjs`, reused by fx and search, so the rules live in one place.
- `safeFailure` allows messages only for three codes this code raises itself. Everything else is a generic 502 `invalid_response`.
- `redirect: "error"` on upstream calls. Host and path were already fixed; this closes the redirect path.
- Headers are checked by a test that reads `netlify.toml`, with no TOML dependency.
- `browserStorage()` falls back to an empty store whose saves fail, which reuses the existing "could not save" message.

## Not done

Short CDN cache for history, spend limits, Dependabot, dropping `'unsafe-inline'` styles, bundle splitting and an error boundary need a decision or browser probing. See the audit.
