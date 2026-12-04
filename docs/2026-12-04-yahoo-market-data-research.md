# Yahoo Finance and portfolio-data integration research

Research date: 2026-12-04

## Scope and relation to the exploration

This is an independent follow-up to [frontend-migration-exploration.md](2026-12-04-frontend-migration-exploration.md), which calls for roughly three years of adjusted daily prices, initially including ETF5IT.JO, while keeping holdings in the browser. Its conclusion that no free production source was verified remains reasonable: public access, a working endpoint, and an unofficial client do not establish production rights or coverage.

## Findings

### Yahoo Finance: documented terms vs. observed interface

**Verified from Yahoo's terms:** Yahoo's [General Terms of Use](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) prohibit accessing or collecting data from its services by automated means (including scrapers and data-gathering tools) “for any purpose without our express, prior permission.” The terms also describe a limited, revocable, non-transferable license for software and APIs Yahoo may provide as part of its services, subject to the terms and additional guidelines. This is a significant obstacle to treating an undocumented public endpoint as an authorized app data feed.

**Not established:** I found no official Yahoo Finance developer/API documentation granting general access to historical prices through `query1.finance.yahoo.com/v8/finance/chart/{symbol}`. The endpoint is widely implemented by third-party clients, but its observed availability is not evidence of a public API commitment, service-level guarantee, or permission to automate, cache, or redistribute. Yahoo may offer separately documented/licensed products; check directly with Yahoo for the intended use.

**Documented/unofficial client:** The [yfinance project README](https://github.com/ranaroussi/yfinance) calls itself an open-source tool that uses Yahoo's publicly available APIs, states it is not affiliated with Yahoo, and says it is intended for research/educational purposes. It points users to Yahoo's terms and says the downloaded data is intended for personal use. This describes the client, not a Yahoo grant of rights. It cannot by itself authorize use in a hosted application, server proxy, or multi-user product.

**Endpoint behavior (secondary implementation evidence, not Yahoo documentation):** yfinance source uses the `/v8/finance/chart/` route and requests `events=div,splits`; its history API exposes raw and auto-adjusted series. That is evidence of current client implementation, not proof of Yahoo's supported interface or any guarantee that returned `adjclose` is appropriate for every instrument. ETF5IT.JO identity, three-year coverage, adjustment quality, currency/quote units, and stability were not independently verified in this research.

### Client-side and server-side access patterns

| Pattern | What it means | Main caveats |
| --- | --- | --- |
| Browser calls a vendor's documented API | User's browser requests prices directly, usually with a vendor API key. | A key embedded in frontend code is public. Browser CORS policy can prevent access; CORS success does not grant data rights. Every user's calls consume quota and expose request patterns. Suitable only if vendor terms explicitly permit this client use and key restrictions/quotas are acceptable. |
| Netlify/serverless proxy | Function keeps a provider key off the client, validates symbols/ranges, limits requests, and optionally caches responses. | Protects the key, not the data license. It makes the service operator the automated requester and may create multi-user redistribution/caching issues. Add rate limits, allowlists, response bounds, timeouts, and avoid logging holdings. Function credits/quota also matter (see the exploration's Netlify constraint). |
| User-triggered local fetch | Browser requests prices only after the user asks; holdings remain local and only symbols/date ranges need leave the device. | Reduces portfolio-data exposure but still sends symbols and IP/browser metadata to the source. Does not solve endpoint permission, CORS, quota, or vendor key secrecy. |
| Broker/aggregation connection | User consents to a broker-data integration, which returns account holdings/transactions; prices/market history may still require a separate licensed feed. | Requires consent, sensitive credential/token handling, provider coverage, security controls, and clear retention/deletion policies. Do not infer that account aggregation supplies historical market prices or that broker API access permits redistribution. |

**Smallest defensible architecture for this project:** Keep holdings and optimizer calculations in-browser as intended. Introduce a market-data provider boundary only after selecting a source whose written terms cover the app's exact use. If credentials are required, a narrow serverless endpoint can protect them; accept only bounded ticker/date inputs, return only needed daily fields, cache only if contract permits, and make data provenance/freshness explicit. Do not use a Yahoo proxy as a workaround for the General Terms. If Yahoo is only used manually for an individual, personal workflow, use its official website rather than automating it.

### Alternatives with first-party documentation

- **Alpha Vantage:** Its [API documentation](https://www.alphavantage.co/documentation/) describes daily raw time series and a daily adjusted endpoint with split/dividend adjustment; full daily history is premium, while free daily compact output is the latest 100 observations. The [Terms of Service](https://www.alphavantage.co/terms_of_service/) grant personal, non-commercial use and define certain use beyond private individual investment analysis as commercial. These documents do not confirm ETF5IT.JO coverage, three-year access at a suitable price, or a blanket right to redistribute responses through a public app. Verify symbol coverage and written product/data rights with the provider.
- **Plaid Investments (account data, not a price-history replacement):** [Plaid's Investments documentation](https://plaid.com/docs/investments/) documents user-linked investment holdings and transactions APIs, with institutions/products and update behavior; it says holdings updates are checked at least daily on market days, with most changes detected overnight. This is a broker/account aggregation route, not evidence of a three-year adjusted daily market-price endpoint. Coverage and availability are provider/account dependent; review Plaid's applicable agreements, regional support, pricing, consent, and retention terms before considering it. It is not verified for EasyEquities or South African accounts.
- **Broker APIs:** A broker's official API can be appropriate for that broker's own account data, but connectability, historical bars, entitlements, exchange fees, and permitted display/use are provider-specific. No South African broker API was verified here as a supported, permissioned source for this application's target EasyEquities accounts. Avoid assuming that a US broker's API will cover JSE ETF history or EasyEquities.

## Privacy and security implications

- If holdings are truly local, do not send quantities, cost basis, or account identifiers to a price provider; request only symbols and necessary ranges. Symbols alone can still reveal a user's interests and are linked to network metadata.
- Avoid third-party analytics/session replay on screens containing portfolio values. Do not place broker tokens, API keys, or account credentials in browser storage, URLs, logs, or error reports.
- A server proxy can hide provider secrets but becomes a data-processing boundary; minimize request logging and retention, set restrictive access controls, and document what is transmitted.
- For any account connection, use a first-party hosted consent/authorization flow where available, least privilege, token encryption, revocation/deletion paths, and explicit disclosure of provider access. Never collect broker passwords directly unless the provider's documented flow expressly requires it.
- Historical investment recommendations are not current quotes or advice. Label delayed/stale data, currency, adjustment basis, and any synthetic proxy; reject or flag missing/overlapping series rather than silently optimizing on incomplete inputs.

## Legal caveats and uncertainty

This is product/engineering research, not legal advice. The Yahoo terms are the primary source for the automation restriction; the conclusion that an app should not automate the chart endpoint without permission is a conservative reading, not a legal opinion about every possible use or jurisdiction. Terms, exchange rules, licensing, and provider products can change. Personal use does not automatically authorize serving data to other users, nor does a noncommercial label settle the issue. Obtain provider permission/licensing advice for a deployed multi-user application.

## Not verified

- No authenticated or live endpoint requests, account signups, or provider support inquiries were made.
- No CORS behavior, rate limits, symbol resolution, series completeness, adjusted ETF5IT prices, or cents-vs-rands units were tested.
- No Yahoo permission, broker integration eligibility, EasyEquities connectivity, South African regulatory analysis, or provider-specific app redistribution rights were obtained.
- Search results were intermittently rate-limited; this note uses first-party terms/docs where located and explicitly marks implementation sources as unofficial.

## Sources

1. Yahoo, [Terms of Service](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) — automated collection restriction and software/API license language.
2. Yahoo Finance, [Additional Terms](https://legal.yahoo.com/us/en/yahoo/terms/product-atos/finance/index.html) — applies to the Finance Community, not a general market-data API grant.
3. yfinance, [project README](https://github.com/ranaroussi/yfinance) and [history implementation](https://github.com/ranaroussi/yfinance/blob/main/yfinance/scrapers/history.py) — unofficial client statements and observed chart endpoint implementation.
4. Alpha Vantage, [API documentation](https://www.alphavantage.co/documentation/) and [Terms of Service](https://www.alphavantage.co/terms_of_service/).
5. Plaid, [Investments docs](https://plaid.com/docs/investments/).
