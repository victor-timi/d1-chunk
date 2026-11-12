import type { BatchItem } from "drizzle-orm/batch";
import { runBatch } from "./run-batch.js";
import type { D1BatchDatabase } from "./types.js";
import { uniqueChunks } from "./unique-chunks.js";

export interface BatchInChunksOptions {
  /** Items per statement. Defaults to 90. */
  size?: number;
}

/**
 * Builds one statement per chunk of distinct items and runs them all in a single
 * `db.batch`, so an update or delete over any number of ids is all or nothing.
 * Resolves to the number of statements run.
 */
export async function batchInChunks<Item>(
  db: D1BatchDatabase,
  items: readonly Item[],
  build: (chunk: Item[], index: number) => BatchItem<"sqlite">,
  options: BatchInChunksOptions = {},
): Promise<number> {
  return runBatch(db, uniqueChunks(items, options.size).map(build));
}
