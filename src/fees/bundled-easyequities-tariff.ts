import snapshot from "./easyequities-tariff.json" with { type: "json" };
import { validateEasyEquitiesTariff } from "./easyequities-tariff.ts";

/** The reviewed snapshot shipped with the app, validated once at load. */
export const bundledEasyEquitiesTariff = validateEasyEquitiesTariff(snapshot);
