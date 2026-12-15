import type { Portfolio } from "../analysis.ts";
import { decodePortfolio } from "./decode.ts";
import { emptyPortfolio } from "./holdings.ts";
import type { KeyValueStore } from "./storage.ts";

export const STORAGE_KEY = "portfolio";
const LEGACY_KEYS = ["portfolio-ZAR", "portfolio-TFSA"];

export const LEGACY_RESET_PROMPT =
  "Earlier ZAR and TFSA browser records will be permanently deleted. Continue with one empty portfolio?";
const UNREMOVABLE_LEGACY =
  "Earlier records could not be safely removed. They have been left in place; editing is disabled.";
const UNREADABLE =
  "Saved portfolio could not be read. Changes cannot be saved; existing data has not been replaced.";

export type SaveOutcome = "saved" | "failed" | "read-only";

/** Owns the saved record. Once storage is unreadable it is read-only and never writes. */
export class PortfolioStorage {
  /** Set when saved data cannot be trusted; the UI disables editing. */
  readOnlyReason = "";

  private readonly storage: KeyValueStore;

  constructor(storage: KeyValueStore) {
    this.storage = storage;
  }

  /** `confirmLegacyReset` is the UI's confirmation; declining leaves legacy records untouched. */
  load(confirmLegacyReset: () => boolean): Portfolio {
    try {
      if (this.legacyRecords().length && confirmLegacyReset() && !this.removeLegacy()) {
        this.readOnlyReason = UNREMOVABLE_LEGACY;
        return emptyPortfolio();
      }
      const data = this.storage.getItem(STORAGE_KEY);
      if (data === null) return emptyPortfolio();
      const decoded = decodePortfolio(JSON.parse(data));
      if (!decoded.ok) throw new Error(decoded.message);
      return decoded.value;
    } catch {
      this.readOnlyReason = UNREADABLE;
      return emptyPortfolio();
    }
  }

  save(portfolio: Portfolio): SaveOutcome {
    if (this.readOnlyReason) return "read-only";
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
      return "saved";
    } catch {
      return "failed";
    }
  }

  private legacyRecords() {
    return LEGACY_KEYS.map((key) => [key, this.storage.getItem(key)] as const).filter(
      (entry): entry is readonly [string, string] => entry[1] !== null,
    );
  }

  /** Removes all legacy records or restores them and reports failure. */
  private removeLegacy(): boolean {
    const legacy = this.legacyRecords();
    try {
      for (const [key] of legacy) this.storage.removeItem(key);
      return true;
    } catch {
      for (const [key, data] of legacy) {
        try {
          this.storage.setItem(key, data);
        } catch {
          /* best-effort rollback */
        }
      }
      return false;
    }
  }
}
