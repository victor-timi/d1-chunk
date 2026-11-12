import type { SQLiteInsertValue, SQLiteTable } from "drizzle-orm/sqlite-core";
import { chunk } from "./chunk.js";
import { assertChunkSize, D1_MAX_PARAMETERS } from "./limits.js";
import { packByParameters } from "./pack-by-parameters.js";
import { rowsPerStatement } from "./rows-per-statement.js";
import { runBatch } from "./run-batch.js";
import type { D1InsertDatabase } from "./types.js";

export interface InsertInChunksOptions {
  /**
   * Parameters each row binds. When set, every statement gets
   * `floor(maxParameters / columnsPerRow)` rows. When left out, each row is measured
   * from the SQL Drizzle generates for it, which also counts JS-side defaults.
   */
  columnsPerRow?: number;
  /** Parameter budget per statement. Defaults to D1's limit of 100. */
  maxParameters?: number;
}

/**
 * Inserts `rows` as several multi-row inserts that each stay under D1's parameter
 * limit, all in one `db.batch`: if any row fails, none are written.
 * Resolves to the number of insert statements run.
 */
export async function insertInChunks<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  rows: readonly SQLiteInsertValue<TTable>[],
  options: InsertInChunksOptions = {},
): Promise<number> {
  const maxParameters = options.maxParameters ?? D1_MAX_PARAMETERS;
  assertChunkSize(maxParameters);
  const groups = groupRows(db, table, rows, maxParameters, options.columnsPerRow);
  return runBatch(
    db,
    groups.map((group) => db.insert(table).values(group)),
  );
}

function groupRows<TTable extends SQLiteTable>(
  db: D1InsertDatabase,
  table: TTable,
  rows: readonly SQLiteInsertValue<TTable>[],
  maxParameters: number,
  columnsPerRow: number | undefined,
): SQLiteInsertValue<TTable>[][] {
  if (columnsPerRow === undefined) {
    const measure = (row: SQLiteInsertValue<TTable>): number =>
      db.insert(table).values(row).toSQL().params.length;
    return packByParameters(rows, measure, maxParameters);
  }
  return chunk(rows, rowsPerStatement(columnsPerRow, maxParameters));
}
