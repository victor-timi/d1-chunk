import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";
import type { Cost } from "./pack-by-cost.js";
import type { BatchStatement, D1InsertDatabase } from "./types.js";

const VALUES_MARKER = ") values ";
const encoder = new TextEncoder();

/** A statement's parameters and SQL bytes, plus the bytes before its first row. */
export interface Measured extends Cost {
  /** Bytes of `insert into "t" ("a", "b") values `. */
  head: number;
}

export function measure(statement: BatchStatement): Measured {
  const { sql, params } = statement.toSQL();
  const start = sql.indexOf(VALUES_MARKER);
  const head = start === -1 ? sql : sql.slice(0, start + VALUES_MARKER.length);
  return {
    parameters: params.length,
    bytes: encoder.encode(sql).length,
    head: encoder.encode(head).length,
  };
}

/** What one row adds to a multi-row insert: its parameters and its `(...)` text. */
export function rowCost<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  row: SQLiteInsertValue<TTable>,
): Cost {
  const single = measure(db.insert(table).values(row));
  return { parameters: single.parameters, bytes: single.bytes - single.head };
}
