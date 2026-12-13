import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";
import { type InsertInChunksOptions, planInsert } from "./plan-insert.js";
import { batchResults, runBatch } from "./run-batch.js";
import type { BatchStatement, BuildInsert, D1InsertDatabase } from "./types.js";

export interface InsertWithOptions<TTable extends SQLiteTable> extends InsertInChunksOptions {
  /**
   * Builds each chunk's statement, for example
   * `(chunk) => db.insert(users).values(chunk).onConflictDoNothing()`.
   */
  build?: BuildInsert<TTable>;
}

/**
 * Inserts `rows` as several multi-row inserts that each stay under D1's parameter
 * and SQL length limits, all in one `db.batch`: if any row fails, none are written.
 * Resolves to the number of insert statements run.
 */
export async function insertInChunks<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  rows: readonly SQLiteInsertValue<TTable>[],
  options: InsertWithOptions<TTable> = {},
): Promise<number> {
  const build = options.build ?? ((chunk): BatchStatement => db.insert(table).values(chunk));
  return runBatch(db, planInsert(db, table, rows, build, options));
}

/**
 * `insertInChunks` for upserts and `returning`: `build` makes each chunk's statement,
 * and the rows every statement returns are joined in statement order.
 */
export async function insertReturningInChunks<TTable extends SQLiteTable, TRow>(
  db: D1InsertDatabase,
  table: TTable,
  rows: readonly SQLiteInsertValue<TTable>[],
  build: BuildInsert<TTable, BatchStatement & PromiseLike<TRow[]>>,
  options: InsertInChunksOptions = {},
): Promise<TRow[]> {
  const results = await batchResults(db, planInsert(db, table, rows, build, options));
  return (results as TRow[][]).flat();
}
