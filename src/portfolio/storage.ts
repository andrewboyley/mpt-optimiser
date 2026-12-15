/** The seam: a Web Storage subset. `window.localStorage` satisfies it directly. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const browserStorage = (): KeyValueStore => globalThis.localStorage;

export function memoryStorage(initial: Record<string, string> = {}): KeyValueStore {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}
