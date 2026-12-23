## Decisions

- One shared `methodNotAllowed` and `safeFailure` in `history.mjs`, reused by fx and search, so the rules live in one place.
- `safeFailure` allows messages only for three codes this code raises itself. Everything else is a generic 502 `invalid_response`.
- `redirect: "error"` on upstream calls. Host and path were already fixed; this closes the redirect path.
- Headers are checked by a test that reads `netlify.toml`, with no TOML dependency.
- `browserStorage()` falls back to an empty store whose saves fail, which reuses the existing "could not save" message.

- Help stays in the main bundle: its focus handling in `syncRoute` needs it to render synchronously.
- No service worker: holdings are local, prices need the network and are cached in IndexedDB, and a worker risks serving stale app code after a deploy.
- Rate limits stay as `config.rateLimit` per IP, which Netlify documents as available on all plans. Global spend caps are an account setting and not buildable here.
