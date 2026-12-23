## ADDED Requirements

### Requirement: Hardened market-data proxy

The market-data functions SHALL answer methods other than GET with 405 and an `Allow: GET` header, SHALL send `Cross-Origin-Resource-Policy: same-origin` and no CORS allow headers, SHALL NOT follow upstream redirects, and SHALL return fixed text for errors they did not raise with a known code.

#### Scenario: Unsupported method

- **WHEN** a client sends POST or OPTIONS to a function
- **THEN** the reply is 405 JSON with `Allow: GET`

#### Scenario: Unexpected failure

- **WHEN** an unexpected error occurs while reading an upstream reply
- **THEN** the reply is 502 `invalid_response` with generic text and no internal detail

#### Scenario: Cached success, uncached failure

- **WHEN** history or FX succeeds
- **THEN** the reply is cacheable on the CDN for five minutes, and every error reply is `no-store`
