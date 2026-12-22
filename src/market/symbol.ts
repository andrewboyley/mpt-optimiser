/** A provider symbol as typed or stored: letters, digits and . - = ^ (BTC-USD, EURUSD=X, ^GSPC, VOD.L). */
export const isSymbol = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z0-9^][A-Z0-9.=^-]{0,31}$/.test(value);

export const normaliseSymbol = (input: string) => input.trim().toUpperCase();
