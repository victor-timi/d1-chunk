import { assertChunkSize } from "./limits.js";

/** Splits `items` into consecutive arrays of at most `size` items. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  assertChunkSize(size);
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}
