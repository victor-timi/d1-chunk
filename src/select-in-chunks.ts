import { uniqueChunks } from "./unique-chunks.js";

export interface SelectInChunksOptions<Row> {
  /** Ids per query. Defaults to 90; lower it when the query binds more than ten other values. */
  size?: number;
  /** Sorts the joined rows, since each chunk is ordered on its own. The sort is stable. */
  compare?: (a: Row, b: Row) => number;
}

/**
 * Runs `query` once per chunk of distinct ids, in order, and joins the rows.
 * Works with any query that returns an array: Drizzle builders or raw D1 calls.
 */
export async function selectInChunks<Id, Row>(
  ids: readonly Id[],
  query: (chunk: Id[]) => PromiseLike<readonly Row[]>,
  options: SelectInChunksOptions<Row> = {},
): Promise<Row[]> {
  const rows: Row[] = [];
  for (const idChunk of uniqueChunks(ids, options.size)) {
    for (const row of await query(idChunk)) {
      rows.push(row);
    }
  }
  return options.compare ? rows.sort(options.compare) : rows;
}
