import { getHistory } from "../history.ts";
import type { Holding, Portfolio } from "./types.ts";
import { editField, type EditableField, type TypedValue } from "./fields.ts";
import {
  addHolding,
  addWallet,
  emptyPortfolio,
  hasHolding,
  removeHolding,
  removeWallet,
  replaceHoldings,
  restoreHolding,
  updateHolding,
} from "./holdings.ts";
import { normaliseSymbol } from "../market/symbol.ts";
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
  private readonly lookup: { fetcher?: typeof fetch; database?: IDBFactory };

  /** `lookup` is where symbol metadata is fetched from; it defaults to the page's fetch and IndexedDB. */
  constructor(
    store: PortfolioStorage,
    lookup: { fetcher?: typeof fetch; database?: IDBFactory } = {},
  ) {
    this.store = store;
    this.lookup = lookup;
  }

  get readOnlyReason() {
    return this.store.readOnlyReason;
  }

  load(confirmLegacyReset: () => boolean) {
    this.portfolio = this.store.load(confirmLegacyReset);
  }

  edit(field: EditableField, typed: TypedValue, currency: string): EditResult {
    const edit = editField(this.portfolio, field, typed, currency);
    return edit.ok ? this.commit(edit.value) : { status: "invalid", message: edit.message };
  }

  /**
   * Confirms the symbol with the provider (which also warms the history cache) and stores the currency,
   * exchange and type it reports. `confirmReplace` runs only when the symbol is already held.
   */
  async add(
    symbolInput: string,
    amount: number | null | undefined,
    confirmReplace: (symbol: string) => boolean,
  ): Promise<EditResult> {
    const symbol = normaliseSymbol(symbolInput);
    let meta;
    try {
      const { series } = await getHistory(symbol, this.lookup);
      meta = { currency: series.currency, exchange: series.exchange, type: series.type };
    } catch (error) {
      return {
        status: "invalid",
        message: error instanceof Error ? error.message : "Symbol lookup failed.",
      };
    }
    const added = addHolding(this.portfolio, symbol, amount, meta);
    if (!added.ok) return { status: "invalid", message: added.message };
    if (hasHolding(this.portfolio, symbol) && !confirmReplace(symbol))
      return { status: "declined" };
    return this.commit(added.value);
  }

  addWallet(currency: string): EditResult {
    const next = addWallet(this.portfolio, currency);
    return next.ok ? this.commit(next.value) : { status: "invalid", message: next.message };
  }

  removeWallet(currency: string): EditResult {
    const next = removeWallet(this.portfolio, currency);
    return next.ok ? this.commit(next.value) : { status: "invalid", message: next.message };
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
