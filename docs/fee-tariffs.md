# Fee profiles and tariff data

The planner prices orders through the `FeeSchedule` interface in `src/fees/fee-schedule.ts`. It never imports broker rules.

| Profile               | Class                     | Notes                                                                                                                                 |
| --------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Standard (default)    | `StandardFeeSchedule`     | The user's own buy and sell rate and minimum. Saved legacy records load as Standard; any old per-holding eligibility data is ignored. |
| EasyEquities estimate | `EasyEquitiesFeeSchedule` | Published-tariff estimate. Assumes every holding qualifies; standard market orders, one ZAR or TFSA wallet.                           |

## Quote contract

`quote(order)` returns `{ status: "quoted", feeCents }` or `{ status: "unavailable", reason }`. It must be deterministic, charge nothing for zero gross, and keep `gross + fee` nondecreasing as gross rises, including at rounding and tariff boundaries. The buy-sizing binary search depends on this. A profile that cannot meet it needs a different sizing method before it is registered. `tests/fee-profiles.test.ts` checks monotonicity cent by cent.

An unavailable quote blocks the priced trade. The UI shows the reason and a "Switch to Standard fees" button. Nothing falls back silently. There is no fee cap and no automatic cost-benefit screening.

## EasyEquities tariff snapshot

The data lives in `src/fees/easyequities-tariff.json`, separate from code, and `validateEasyEquitiesTariff` checks it before use. Any invalid field rejects the whole snapshot and blocks EasyEquities pricing. The app does not scrape or infer tariffs.

Fields: `schemaVersion`, `version`, `provider`, `source` (title and https URL), `documentDate`, optional `effectiveDate`, `reviewedOn`, `wallets`, `rates` (percent and ZAR values as decimal strings), `roundingAssumption`, `exclusions`. The panel shows the version, date and source link, with rounding and exclusions in a tooltip.

Arithmetic is exact (`bigint`, rates scaled by 1e8). Brokerage is rounded to the cent and floored at the per-order minimum. Settlement and investor protection keep full precision, VAT applies to all three, and the aggregate is rounded half-up. The broker publishes only the brokerage rounding, so the aggregate step is an assumption. See `docs/2026-12-07-easyequities-fees-research.md`.

## Review, validate and replace

1. Read the current broker cost profile and compare each rate, minimum and VAT with the research notes. Record unresolved differences.
2. Edit `easyequities-tariff.json`: bump `version`, set `documentDate`, `effectiveDate` if known, and `reviewedOn`.
3. Run `npm run test:unit`. The worked-example test in `tests/fee-profiles.test.ts` pins the R1,000 example to R3.79 and must be updated with the new expected values.
4. Run `npm run test:fee-profiles` with Vite on port 4179.
5. Replacing the file needs no code change unless `schemaVersion` changes.
