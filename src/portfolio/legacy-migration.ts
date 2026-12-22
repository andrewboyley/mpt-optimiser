/** Pre-single-portfolio browser records (one per wallet). Migration data, not portfolio logic. */
export const LEGACY_KEYS = ["portfolio-ZAR", "portfolio-TFSA"];

export const LEGACY_RESET_PROMPT =
  "Earlier ZAR and TFSA browser records will be permanently deleted. Continue with one empty portfolio?";

/** Every earlier saved portfolio and ticker,value CSV is JSE data in rand. */
export const LEGACY_CURRENCY = "ZAR";
/** A bare earlier ticker becomes its Yahoo JSE symbol. */
export const legacySymbol = (ticker: string) => (ticker.endsWith(".JO") ? ticker : `${ticker}.JO`);
