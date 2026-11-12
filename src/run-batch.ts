import type { BatchItem } from "drizzle-orm/batch";
import type { D1BatchDatabase } from "./types.js";

/** Runs every statement in one D1 batch, which commits or rolls back as a whole. */
export async function runBatch(
  db: D1BatchDatabase,
  statements: readonly BatchItem<"sqlite">[],
): Promise<number> {
  const [first, ...rest] = statements;
  if (first === undefined) {
    return 0;
  }
  await db.batch([first, ...rest]);
  return statements.length;
}
