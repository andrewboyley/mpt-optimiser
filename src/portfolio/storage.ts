/** The seam: a Web Storage subset. `window.localStorage` satisfies it directly. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Blocked site data throws on access; an empty store that cannot save lets the app start and say so. */
export const browserStorage = (): KeyValueStore => {
  try {
    return globalThis.localStorage;
  } catch {
    return {
      getItem: () => null,
      setItem: () => {
        throw new Error("Storage is blocked.");
      },
      removeItem: () => {},
    };
  }
};

export function memoryStorage(initial: Record<string, string> = {}): KeyValueStore {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}
