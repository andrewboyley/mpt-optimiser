/** Five hues, each paired with a dash pattern so colour is never the only signal. */
export const SERIES_STYLES = [
  { color: "#0f62fe", dash: undefined },
  { color: "#9f1853", dash: "6 3" },
  { color: "#005d5d", dash: "2 3" },
  { color: "#6929c4", dash: "9 3 2 3" },
  { color: "#8a3800", dash: "1 4" },
] as const;

/** Colour and dash pair for the nth series; pairs stay unique up to 25 series. */
export const seriesStyle = (n: number) => ({
  color: SERIES_STYLES[n % 5].color,
  dash: SERIES_STYLES[(n + Math.floor(n / 5)) % 5].dash,
});

export type Line = { name: string; values: number[]; style?: number };
export type Mark = "circle" | "diamond" | "triangle";
export type DotRow = { label: string; values: number[] };
export type Series = { name: string; mark: Mark };
