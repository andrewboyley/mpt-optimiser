import { wrap, type IDBPDatabase } from "idb";
import type { HistorySeries } from "./series-rule.ts";

export type CacheRecord = { key: string; formatVersion: number; series: HistorySeries };

const databaseName = "mpt-market-history";
const storeName = "series";

function open(factory: IDBFactory): Promise<IDBPDatabase> {
  const request = factory.open(databaseName, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "key" });
  return wrap(request) as Promise<IDBPDatabase>;
}

export async function readRecord(
  factory: IDBFactory,
  key: string,
): Promise<CacheRecord | undefined> {
  const db = await open(factory);
  try {
    return await db.get(storeName, key);
  } finally {
    db.close();
  }
}

/** Stores `record` unless a usable, newer record is already there. */
export async function writeRecord(
  factory: IDBFactory,
  record: CacheRecord,
  isUsable: (existing: CacheRecord | undefined) => boolean,
): Promise<void> {
  const db = await open(factory);
  try {
    const tx = db.transaction(storeName, "readwrite");
    const current = (await tx.store.get(record.key)) as CacheRecord | undefined;
    if (
      !isUsable(current) ||
      Date.parse(current!.series.retrievedAt) <= Date.parse(record.series.retrievedAt)
    )
      await tx.store.put(record);
    await tx.done;
  } finally {
    db.close();
  }
}
