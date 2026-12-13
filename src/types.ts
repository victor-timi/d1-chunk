import type { BatchItem } from "drizzle-orm/batch";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";

/** Any Drizzle D1 database, whatever its schema. Only `batch` is used. */
export type D1BatchDatabase = Pick<DrizzleD1Database, "batch">;

/** Any Drizzle D1 database, whatever its schema. Only `insert` and `batch` are used. */
export type D1InsertDatabase = Pick<DrizzleD1Database, "batch" | "insert">;

/** A query that can go in `db.batch` and show its SQL. */
export type BatchStatement = BatchItem<"sqlite"> & {
  toSQL(): { sql: string; params: unknown[] };
};

/** Builds the statement for one chunk of rows, for example with an upsert or `returning`. */
export type BuildInsert<TTable extends SQLiteTable, TStatement extends BatchStatement = BatchStatement> = (
  chunk: SQLiteInsertValue<TTable>[],
) => TStatement;
