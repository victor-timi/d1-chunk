import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";
import { assertPositiveInteger } from "./assert-positive-integer.js";
import { chunk } from "./chunk.js";
import { D1_MAX_PARAMETERS, D1_MAX_STATEMENT_BYTES } from "./limits.js";
import { measure, rowCost } from "./measure-insert.js";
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

const ROW_SEPARATOR_BYTES = ", ".length;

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
  const budget = rowBudget(db, table, first, build, options);
  const groups =
    options.columnsPerRow === undefined
      ? packByCost(rows, (row) => rowCost(db, table, row), budget, ROW_SEPARATOR_BYTES)
      : chunk(rows, rowsPerStatement(options.columnsPerRow, budget.parameters));
  return groups.map(build);
}

/** What each statement has left for rows once the insert's own text and values are counted. */
function rowBudget<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  first: SQLiteInsertValue<TTable>,
  build: BuildInsert<TTable>,
  options: InsertInChunksOptions,
): Cost {
  const maxParameters = options.maxParameters ?? D1_MAX_PARAMETERS;
  const maxBytes = options.maxStatementBytes ?? D1_MAX_STATEMENT_BYTES;
  assertPositiveInteger(maxParameters, "maxParameters");
  assertPositiveInteger(maxBytes, "maxStatementBytes");
  const plain = measure(db.insert(table).values(first));
  const finished = measure(build([first]));
  const budget: Cost = {
    parameters: maxParameters - (finished.parameters - plain.parameters),
    bytes: maxBytes - plain.head - (finished.bytes - plain.bytes),
  };
  if (budget.parameters < 1 || budget.bytes < 1) {
    throw new RangeError(
      `The statement leaves no room for rows: ${String(budget.parameters)} parameters and ${String(budget.bytes)} bytes of SQL remain after the insert's own values.`,
    );
  }
  return budget;
}
