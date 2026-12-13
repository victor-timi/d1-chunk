import { assertPositiveInteger } from "./assert-positive-integer.js";
import { D1_MAX_PARAMETERS } from "./limits.js";

/**
 * Rows that fit in one statement when each binds `parametersPerRow` values.
 * Use it as the `size` for `batchInChunks` when building your own inserts or upserts.
 */
export function rowsPerStatement(
  parametersPerRow: number,
  maxParameters: number = D1_MAX_PARAMETERS,
): number {
  assertPositiveInteger(parametersPerRow, "parametersPerRow");
  const rows = Math.floor(maxParameters / parametersPerRow);
  if (rows < 1) {
    throw new RangeError(
      `A row with ${String(parametersPerRow)} parameters cannot fit in ${String(maxParameters)}.`,
    );
  }
  return rows;
}
