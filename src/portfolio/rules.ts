/** The one rule for a money amount or a fee setting: a finite number, never negative. */
export const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
