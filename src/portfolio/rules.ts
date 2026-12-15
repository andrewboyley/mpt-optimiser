/** The one rule for a money amount in ZAR or a fee setting: a finite number, never negative. */
export const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export const isJseTicker = (symbol: string) => /^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(symbol);

export const normaliseTicker = (input: string) => input.trim().toUpperCase();
