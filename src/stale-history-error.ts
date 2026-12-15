/** Raised when history is unusable only because it is stale, so the user may explicitly accept stale data. */
export class StaleHistoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaleHistoryError";
  }
}
