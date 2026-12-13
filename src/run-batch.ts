import type { BatchItem } from "drizzle-orm/batch";
import type { D1BatchDatabase } from "./types.js";

/** Runs every statement in one D1 batch, which commits or rolls back as a whole. */
export async function runBatch(
  db: D1BatchDatabase,
  statements: readonly BatchItem<"sqlite">[],
): Promise<number> {
  await batchResults(db, statements);
  return statements.length;
}

/** Like `runBatch`, but resolves to each statement's result, in order. */
export async function batchResults(
  db: D1BatchDatabase,
  statements: readonly BatchItem<"sqlite">[],
): Promise<unknown[]> {
  const [first, ...rest] = statements;
  if (first === undefined) {
    return [];
  }
  const results: readonly unknown[] = await db.batch([first, ...rest]);
  return [...results];
}
