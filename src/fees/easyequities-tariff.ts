import { RATE_SCALE, type EasyEquitiesRates } from "./easyequities-fee-math.ts";

export type EasyEquitiesTariff = {
  version: string;
  source: { title: string; url: string };
  documentDate: string;
  effectiveDate?: string;
  reviewedOn: string;
  wallets: string[];
  rates: EasyEquitiesRates;
  roundingAssumption: string;
  exclusions: string[];
};

export type TariffResult =
  | { ok: true; tariff: EasyEquitiesTariff }
  | { ok: false; errors: string[] };

export const SUPPORTED_SCHEMA_VERSION = 1;
const PERCENT_SCALE = RATE_SCALE / 100n;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function isoDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
}

function percentToScaled(value: unknown): bigint | undefined {
  if (typeof value !== "string" || !/^\d{1,3}(\.\d{1,6})?$/.test(value)) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const scaled = BigInt(whole) * PERCENT_SCALE + BigInt(fraction.padEnd(6, "0"));
  return scaled <= 100n * PERCENT_SCALE ? scaled : undefined;
}

function zarToCents(value: unknown): bigint | undefined {
  if (typeof value !== "string" || !/^\d{1,4}(\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

const nonEmptyText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/**
 * Validates a reviewed tariff snapshot (see docs/fee-tariffs.md). Any problem
 * rejects the whole snapshot so a bad file can never price a trade.
 */
export function validateEasyEquitiesTariff(raw: unknown): TariffResult {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ["Tariff must be a JSON object."] };
  if (raw.schemaVersion !== SUPPORTED_SCHEMA_VERSION)
    errors.push(`Unsupported tariff schemaVersion; expected ${SUPPORTED_SCHEMA_VERSION}.`);
  if (!nonEmptyText(raw.version)) errors.push("Tariff version is required.");
  if (raw.provider !== "EasyEquities") errors.push("Tariff provider must be EasyEquities.");
  const source = raw.source;
  if (
    !isRecord(source) ||
    !nonEmptyText(source.title) ||
    !String(source.url).startsWith("https://")
  )
    errors.push("Tariff source needs a title and an https URL.");
  if (!isoDate(raw.documentDate)) errors.push("documentDate must be a real YYYY-MM-DD date.");
  if (!isoDate(raw.reviewedOn)) errors.push("reviewedOn must be a real YYYY-MM-DD date.");
  if (raw.effectiveDate !== undefined && !isoDate(raw.effectiveDate))
    errors.push("effectiveDate, when present, must be a real YYYY-MM-DD date.");
  if (isoDate(raw.documentDate) && isoDate(raw.reviewedOn) && raw.reviewedOn! < raw.documentDate!)
    errors.push("reviewedOn cannot precede documentDate.");
  const wallets = raw.wallets;
  if (
    !Array.isArray(wallets) ||
    !wallets.length ||
    wallets.some((wallet) => wallet !== "ZAR" && wallet !== "TFSA") ||
    new Set(wallets).size !== wallets.length
  )
    errors.push("wallets must be a unique, non-empty list of ZAR and TFSA.");
  const rates = raw.rates;
  const parsed = isRecord(rates)
    ? {
        brokerage: percentToScaled(rates.brokeragePercent),
        brokerageMinimumCents: zarToCents(rates.brokerageMinimumZar),
        settlement: percentToScaled(rates.settlementPercent),
        investorProtection: percentToScaled(rates.investorProtectionPercent),
        vat: percentToScaled(rates.vatPercent),
      }
    : undefined;
  if (!parsed || Object.values(parsed).some((value) => value === undefined))
    errors.push(
      "rates must give brokerage, settlement, investor protection and VAT percents (decimal strings, at most 100 with 6 places) and a brokerage minimum in ZAR (2 places).",
    );
  if (!nonEmptyText(raw.roundingAssumption)) errors.push("roundingAssumption is required.");
  if (
    !Array.isArray(raw.exclusions) ||
    !raw.exclusions.length ||
    !raw.exclusions.every(nonEmptyText)
  )
    errors.push("exclusions must list what the estimate leaves out.");
  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    tariff: {
      version: raw.version as string,
      source: { title: (source as any).title, url: (source as any).url },
      documentDate: raw.documentDate as string,
      effectiveDate: raw.effectiveDate as string | undefined,
      reviewedOn: raw.reviewedOn as string,
      wallets: wallets as string[],
      rates: parsed as EasyEquitiesRates,
      roundingAssumption: raw.roundingAssumption as string,
      exclusions: raw.exclusions as string[],
    },
  };
}
