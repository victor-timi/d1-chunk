import { uniqueChunks } from "./unique-chunks.js";

/** The part of a `D1Database` binding that `d1BatchInChunks` uses. */
export interface RawBatchClient<Statement, Result> {
  batch(statements: Statement[]): Promise<Result[]>;
}

/** `?, ?, ?` with one placeholder per value, for building `IN (...)` lists by hand. */
export function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

/**
 * The raw-D1 form of `batchInChunks`: builds one prepared statement per chunk of
 * distinct items and runs them in one `D1Database.batch`, all or nothing.
 */
export async function d1BatchInChunks<Item, Statement, Result>(
  d1: RawBatchClient<Statement, Result>,
  items: readonly Item[],
  build: (chunk: Item[], index: number) => Statement,
  options: { size?: number } = {},
): Promise<Result[]> {
  const statements = uniqueChunks(items, options.size).map(build);
  return statements.length === 0 ? [] : d1.batch(statements);
}
