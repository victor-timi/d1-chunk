import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";
import { chunk } from "./chunk.js";
import { assertChunkSize, D1_MAX_PARAMETERS, D1_MAX_STATEMENT_BYTES } from "./limits.js";
import { type Cost, packByCost } from "./pack-by-cost.js";
import { rowsPerStatement } from "./rows-per-statement.js";
import type { BatchStatement, BuildInsert, D1InsertDatabase } from "./types.js";

export interface InsertInChunksOptions {
  /**
   * Parameters each row binds. When set, every statement gets
   * `floor(maxParameters / columnsPerRow)` rows and SQL length is not measured.
   * When left out, each row is measured from the SQL Drizzle generates for it,
   * which also counts JS-side defaults and inline `sql` values.
   */
  columnsPerRow?: number;
  /** Parameter budget per statement. Defaults to D1's limit of 100. */
  maxParameters?: number;
  /** SQL text budget per statement, in bytes. Defaults to D1's limit of 100,000. */
  maxStatementBytes?: number;
}

const VALUES_MARKER = ") values ";
const ROW_SEPARATOR_BYTES = ", ".length;
const encoder = new TextEncoder();

interface Measured extends Cost {
  /** Bytes before the first row: `insert into "t" ("a", "b") values `. */
  head: number;
}

function measure(statement: BatchStatement): Measured {
  const { sql, params } = statement.toSQL();
  const start = sql.indexOf(VALUES_MARKER);
  const head = start === -1 ? sql : sql.slice(0, start + VALUES_MARKER.length);
  return {
    parameters: params.length,
    bytes: encoder.encode(sql).length,
    head: encoder.encode(head).length,
  };
}

/**
 * Splits `rows` into multi-row inserts that each stay under the parameter and SQL
 * length limits, counting what `build` adds (an upsert's `set`, a `returning` list)
 * against every statement.
 */
export function planInsert<TTable extends SQLiteTable, TStatement extends BatchStatement>(
  db: D1InsertDatabase,
  table: TTable,
  rows: readonly SQLiteInsertValue<TTable>[],
  build: BuildInsert<TTable, TStatement>,
  options: InsertInChunksOptions,
): TStatement[] {
  const [first] = rows;
  if (first === undefined) {
    return [];
  }
  const maxParameters = options.maxParameters ?? D1_MAX_PARAMETERS;
  const maxBytes = options.maxStatementBytes ?? D1_MAX_STATEMENT_BYTES;
  assertChunkSize(maxParameters);
  assertChunkSize(maxBytes);
  const plain = measure(db.insert(table).values(first));
  const finished = measure(build([first]));
  const budget: Cost = {
    parameters: maxParameters - (finished.parameters - plain.parameters),
    bytes: maxBytes - plain.head - (finished.bytes - plain.bytes),
  };
  assertRoomForRows(budget);
  const groups =
    options.columnsPerRow === undefined
      ? packByCost(rows, (row) => rowCost(db, table, row), budget, ROW_SEPARATOR_BYTES)
      : chunk(rows, rowsPerStatement(options.columnsPerRow, budget.parameters));
  return groups.map(build);
}

function assertRoomForRows(budget: Cost): void {
  if (budget.parameters < 1 || budget.bytes < 1) {
    throw new RangeError(
      `The statement leaves no room for rows: ${String(budget.parameters)} parameters and ${String(budget.bytes)} bytes of SQL remain after the insert's own values.`,
    );
  }
}

function rowCost<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  row: SQLiteInsertValue<TTable>,
): Cost {
  const single = measure(db.insert(table).values(row));
  return { parameters: single.parameters, bytes: single.bytes - single.head };
}
