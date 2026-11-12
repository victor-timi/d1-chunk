import type { DrizzleD1Database } from "drizzle-orm/d1";

/** Any Drizzle D1 database, whatever its schema. Only `batch` is used. */
export type D1BatchDatabase = Pick<DrizzleD1Database, "batch">;

/** Any Drizzle D1 database, whatever its schema. Only `insert` and `batch` are used. */
export type D1InsertDatabase = Pick<DrizzleD1Database, "batch" | "insert">;
