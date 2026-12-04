# Frontend migration and market-data exploration

Session date: 2026-12-04

## Current repository

The current Python entry point, `main.py`, loads and saves portfolio holdings through the models in `portfolio/`. The separate legacy Streamlit prototype, `old/ui.py`, fetches historical prices, calculates hierarchical risk parity (HRP) weights, and creates fee-adjusted trade plans. Existing tests provide little coverage. The legacy notebook and application were not run during this session.

## Intended direction

- Move to a Svelte and Tailwind frontend using [UI SDK](https://ui-sdk.dev/). Its Svelte documentation specifies Svelte 5.33 or newer.
- Host on Netlify's free plan, prioritizing a strict free tier. Netlify functions and caching are acceptable when useful; requests should be initiated by users and resources used carefully.
- Target South African EasyEquities accounts initially. The first test instrument is the 1nvest S&P 500 Information Technology feeder ETF: JSE code `ETF5IT`, Yahoo symbol `ETF5IT.JO`, ISIN `ZAE000255063`. No `portfolio.csv` was found in the repository.
- Preserve the useful legacy workflow: holdings, historical prices, HRP weights, and fee-aware cash-amount rebalance recommendations. Use long-only positions, allow added cash, and avoid borrowing. Withdrawals are out of scope unless already supported by the prototype.
- Hold portfolio information locally in the browser. Preserve holdings CSV import/export, confirm before replacing or clearing holdings, and provide responsive, accessible controls. Do not add historical-price CSV import to the first version.
- Prefer three or more years of adjusted daily history. A one-year lookback is a possible fallback, not the preferred baseline. Fetch on user request; report data freshness and errors. Do not silently omit assets with insufficient overlapping history.
- Support a chosen base currency. Converting holdings alone is insufficient for cross-currency optimization: historical asset and FX series must be aligned to reflect returns in the base currency. For JSE-listed ETF5IT, avoid converting its rand-denominated price a second time. Check whether quotes are in cents or rands.
- Make fee assumptions visible and editable. Investigate EasyEquities' account- and instrument-specific buy/sell charges before adopting legacy calculations. Clearly distinguish fee-inclusive from fee-exclusive trade amounts.
- Verify the replacement against legacy behavior where appropriate, but do not reproduce assumptions shown to be incorrect. When the replacement is verified, preserve the pre-migration project on a separate pushed branch before removing legacy application files from the working branch. Confirm the remote, branch name, and file scope before doing so.
- Prepare deployment configuration; obtain separate approval before publishing. No accounts, branches, deployments, or application code were changed during exploration.

## Hosting constraint

[Netlify's credit-based Free plan](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) documents 300 monthly credits with a hard limit. According to its [billing FAQ](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/), exhausting the team allowance pauses all sites on that team until the next cycle. Account-specific legacy plans may differ. Functions, requests, bandwidth, and deploys consume credits.

## Market-data investigation

No source was verified to provide three years of split- and dividend-adjusted daily ETF5IT history for a free production app with suitable terms. A provider's public chart, an open-source client library, or a proxy does not establish rights to automate, cache, or redistribute the underlying data.

| Candidate | Finding |
| --- | --- |
| [Yahoo Finance](https://finance.yahoo.com/quote/ETF5IT.JO/) | Lists ETF5IT and is used by the legacy prototype. A documented, permitted free historical-data integration for the intended app remains unverified. [yfinance](https://ranaroussi.github.io/yfinance/) is unofficial and directs users to Yahoo's terms. |
| [MyStocks Africa](https://partners.mystocks.africa/partners/docs/historical-market-data) | Lists ETF5IT and documents JSE ETF data. Production requires approval; a free production entitlement is unverified. Documented stock candles are raw and limited to 366 days per daily request. Its [licensing terms](https://partners.mystocks.africa/partners/docs/data-licensing) include sub-account and cache restrictions; ETF coverage, adjustment data, and suitability require confirmation. |
| [EODHD](https://eodhd.com/pricing) | Free plan documents one year of history and 20 daily calls. Its EOD API describes split- and dividend-adjusted close; actual ETF5IT API coverage remains unverified. |
| [Twelve Data](https://twelvedata.com/stocks/) | Free Basic covers US markets and trial international symbols, not confirmed general JSE coverage. |
| [Alpha Vantage](https://www.alphavantage.co/documentation/) | Free daily data is limited to the latest 100 observations; full daily history and daily adjusted data are premium. ETF5IT coverage is unverified. |
| [Mansa API](https://mansaapi.com/docs/markets) | Documents deep JSE history on Pro and above; ETF5IT coverage is unverified. |
| [DataCedar](https://datacedar.com/markets/jse) | Its JSE page lists zero ETFs and one year of free daily history. |
| [AxionQuant](https://axionquant.com/docs/01-market-data/ETFs/historical-prices) | ETF documentation mentions free major US ETFs, while its [pricing page](https://axionquant.com/pricing) lists one year of history on Free and ETFs under Starter. Free ETF5IT coverage is unverified. |
| [EasyEquities Compare](https://compare.easyequities.co.za/etf/etf5it-1nvest-s-and-p-500-info-tech-etf) and [StockAnalysis](https://stockanalysis.com/quote/jse/ETF5IT/history/) | Display ETF5IT history, but API and reuse rights are unverified. EasyEquities describes its chart as excluding dividends; StockAnalysis describes split adjustment. |
| [Stooq](https://stooq.com/db/h/) and [JSE](https://www.jse.co.za/data/historical-data) | No ETF5IT/JSE dataset was found in Stooq's published catalogue. JSE offers historical data and considers fee waivers for qualifying educational use; this project has not established eligibility. |

Search results and provider terms can change. Some searches were rate-limited. No provider accounts were registered, authenticated requests made, or CORS and actual series completeness verified.

## Open questions

1. Find a permitted free source with three years of adjusted ETF5IT daily history, then validate instrument identity, actual coverage, units, CORS, cache rights, and deployment terms.
2. Decide whether an explicitly labelled proxy based on the underlying ETF and FX is acceptable if actual ETF5IT history is unavailable. Such a proxy is not the same as the traded fund's returns.
3. Determine which EasyEquities account types and instruments are in the first release. Separate ZAR, TFSA, and foreign-currency accounts must not silently share available cash.
4. Review the prototype's uniform annual fee adjustment and transaction-fee calculations against current EasyEquities cost profiles before deciding what constitutes valid parity.
5. Choose another representative instrument to test correlations and rebalance behavior: a single holding has a trivial 100% allocation.
