import type { Holding, Portfolio } from "../analysis.ts";
import { editField, type EditableField, type TypedValue } from "./fields.ts";
import {
  addHolding,
  emptyPortfolio,
  hasHolding,
  removeHolding,
  replaceHoldings,
  restoreHolding,
  updateHolding,
} from "./holdings.ts";
import { defaultMarket } from "../market/default.ts";
import { normaliseTicker } from "../market/profile.ts";
import type { PortfolioStorage, SaveOutcome } from "./store.ts";

/** Plain-data result of an edit: refused with a message, declined by the user, or applied and saved. */
export type EditResult =
  | { status: "invalid"; message: string }
  | { status: "declined" }
  | { status: SaveOutcome };

/** Owns the working portfolio, the last removed holding for undo, and saving after every accepted edit. */
export class PortfolioSession {
  portfolio: Portfolio = emptyPortfolio();
  removed: { holding: Holding; index: number } | undefined;

  private readonly store: PortfolioStorage;

  constructor(store: PortfolioStorage) {
    this.store = store;
  }

  get readOnlyReason() {
    return this.store.readOnlyReason;
  }

  load(confirmLegacyReset: () => boolean) {
    this.portfolio = this.store.load(confirmLegacyReset);
  }

  edit(field: EditableField, typed: TypedValue): EditResult {
    const edit = editField(this.portfolio, field, typed);
    return edit.ok ? this.commit(edit.value) : { status: "invalid", message: edit.message };
  }

  /** `confirmReplace` runs only when the ticker is already held. */
  add(
    ticker: string,
    amount: number | null | undefined,
    confirmReplace: (symbol: string) => boolean,
  ): EditResult {
    const added = addHolding(this.portfolio, ticker, amount);
    if (!added.ok) return { status: "invalid", message: added.message };
    const symbol = normaliseTicker(defaultMarket, ticker);
    if (hasHolding(this.portfolio, symbol) && !confirmReplace(symbol))
      return { status: "declined" };
    return this.commit(added.value);
  }

  updateValue(ticker: string, amount: number | null): EditResult {
    const updated = updateHolding(this.portfolio, ticker, amount);
    return updated.ok
      ? this.commit(updated.value)
      : { status: "invalid", message: updated.message };
  }

  remove(ticker: string): EditResult {
    const index = this.portfolio.holdings.findIndex((h) => h.ticker === ticker);
    const next = removeHolding(this.portfolio, ticker);
    if (!next.ok) return { status: "invalid", message: next.message };
    this.removed = { holding: this.portfolio.holdings[index], index };
    return this.commit(next.value);
  }

  undo(): EditResult | undefined {
    if (!this.removed) return undefined;
    const { holding, index } = this.removed;
    this.removed = undefined;
    return this.commit(restoreHolding(this.portfolio, holding, index));
  }

  dismissUndo() {
    this.removed = undefined;
  }

  replaceAll(holdings: Holding[]): EditResult {
    return this.commit(replaceHoldings(this.portfolio, holdings));
  }

  clear(): EditResult {
    this.removed = undefined;
    return this.replaceAll([]);
  }

  private commit(next: Portfolio): EditResult {
    this.portfolio = next;
    return { status: this.store.save(next) };
  }
}
