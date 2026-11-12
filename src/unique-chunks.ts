import { chunk } from "./chunk.js";
import { DEFAULT_CHUNK_SIZE } from "./limits.js";

/** Drops repeated values (compared with SameValueZero), then chunks what is left. */
export function uniqueChunks<T>(items: readonly T[], size: number = DEFAULT_CHUNK_SIZE): T[][] {
  return chunk([...new Set(items)], size);
}
