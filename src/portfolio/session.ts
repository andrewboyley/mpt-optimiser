import { getHistory } from "../history.ts";
import type { Holding, Portfolio } from "./types.ts";
import { editField, type EditableField, type TypedValue } from "./fields.ts";
import {
  addHolding,
  addWallet,
  clearHoldings,
  emptyPortfolio,
  findWallet,
  hasHolding,
  importHoldings,
  removeHolding,
  removeWallet,
  renameWallet,
  restoreHolding,
  setHomeCurrency,
  updateHolding,
  type ImportRow,
  type Valid,
} from "./holdings.ts";
import { normaliseSymbol } from "../market/symbol.ts";
import type { PortfolioStorage, SaveOutcome } from "./store.ts";

/** Plain-data result of an edit: refused with a message, declined by the user, or applied and saved. */
export type EditResult =
  | {
      status: "invalid";
      message: string;
      /** A symbol refused for trading in another currency than its wallet's. */
      mismatch?: { symbol: string; currency: string };
    }
  | { status: "declined" }
  | { status: SaveOutcome };

/** Owns the working portfolio, the last removed holding for undo, and saving after every accepted edit. */
export class PortfolioSession {
  portfolio: Portfolio = emptyPortfolio();
  removed: { walletId: string; holding: Holding; index: number } | undefined;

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

  edit(field: EditableField, typed: TypedValue, walletId: string): EditResult {
    return this.apply(editField(this.portfolio, field, typed, walletId));
  }

  /**
   * Confirms the symbol with the provider (which also warms the history cache) and stores the currency,
   * exchange and type it reports, in the given wallet. `confirmReplace` runs only when that wallet
   * already holds the symbol.
   */
  async add(
    walletId: string,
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
    const added = addHolding(this.portfolio, walletId, symbol, amount, meta);
    if (!added.ok) return this.refusal(added);
    const wallet = findWallet(this.portfolio, walletId)!;
    if (hasHolding(wallet, symbol) && !confirmReplace(symbol)) return { status: "declined" };
    return this.commit(added.value);
  }

  addWallet(name: string, currency: string): EditResult {
    return this.apply(addWallet(this.portfolio, name, currency));
  }

  setHomeCurrency(currency: string): EditResult {
    return this.apply(setHomeCurrency(this.portfolio, currency));
  }

  renameWallet(walletId: string, name: string): EditResult {
    return this.apply(renameWallet(this.portfolio, walletId, name));
  }

  removeWallet(walletId: string): EditResult {
    return this.apply(removeWallet(this.portfolio, walletId));
  }

  updateValue(walletId: string, ticker: string, amount: number | null): EditResult {
    return this.apply(updateHolding(this.portfolio, walletId, ticker, amount));
  }

  remove(walletId: string, ticker: string): EditResult {
    const holdings = findWallet(this.portfolio, walletId)?.holdings ?? [];
    const index = holdings.findIndex((h) => h.ticker === ticker);
    const next = removeHolding(this.portfolio, walletId, ticker);
    if (!next.ok) return this.refusal(next);
    this.removed = { walletId, holding: holdings[index], index };
    return this.commit(next.value);
  }

  undo(): EditResult | undefined {
    if (!this.removed) return undefined;
    const { walletId, holding, index } = this.removed;
    this.removed = undefined;
    return this.commit(restoreHolding(this.portfolio, walletId, holding, index));
  }

  dismissUndo() {
    this.removed = undefined;
  }

  /** Replaces every holding with the imported rows, creating the wallets they name. */
  importRows(rows: ImportRow[]): EditResult {
    this.removed = undefined;
    return this.apply(importHoldings(this.portfolio, rows));
  }

  clear(): EditResult {
    this.removed = undefined;
    return this.commit(clearHoldings(this.portfolio));
  }

  private apply(next: Valid<Portfolio>): EditResult {
    return next.ok ? this.commit(next.value) : this.refusal(next);
  }

  private refusal(refused: Extract<Valid<Portfolio>, { ok: false }>): EditResult {
    return { status: "invalid", message: refused.message, mismatch: refused.mismatch };
  }

  private commit(next: Portfolio): EditResult {
    this.portfolio = next;
    return { status: this.store.save(next) };
  }
}
