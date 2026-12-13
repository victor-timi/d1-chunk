import { asc, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { selectInChunks } from "d1-chunk";
import { db, itemIds, items, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems(1000);
});

function byIds(chunk: string[]) {
  return db.select().from(items).where(inArray(items.id, chunk));
}

describe("selectInChunks", () => {
  it("reads 1,000 ids that a single inArray refuses", async () => {
    const rows = await selectInChunks(itemIds(1000), byIds);
    expect(rows).toHaveLength(1000);
    expect(new Set(rows.map((row) => row.id)).size).toBe(1000);
  });

  it("queries each id once when the input repeats", async () => {
    const seen: string[] = [];
    const ids = itemIds(300);
    const rows = await selectInChunks([...ids, ...ids.slice(0, 150)], (chunk) => {
      seen.push(...chunk);
      return byIds(chunk);
    });
    expect(rows).toHaveLength(300);
    expect(seen).toEqual(ids);
  });

  it("runs ceil(n / 90) queries by default and honours size", async () => {
    const sizes: number[] = [];
    const record = (chunk: string[]) => {
      sizes.push(chunk.length);
      return byIds(chunk);
    };
    await selectInChunks(itemIds(200), record);
    expect(sizes).toEqual([90, 90, 20]);
    sizes.length = 0;
    await selectInChunks(itemIds(250), record, { size: 50 });
    expect(sizes).toEqual([50, 50, 50, 50, 50]);
  });

  it("handles exactly 100 ids at size 100 in one query", async () => {
    let calls = 0;
    const rows = await selectInChunks(
      itemIds(100),
      (chunk) => {
        calls += 1;
        return byIds(chunk);
      },
      { size: 100 },
    );
    expect(rows).toHaveLength(100);
    expect(calls).toBe(1);
  });

  it("re-sorts the joined rows with a stable compare", async () => {
    const ids = itemIds(400).reverse();
    const rows = await selectInChunks(
      ids,
      (chunk) => db.select().from(items).where(inArray(items.id, chunk)).orderBy(asc(items.rank)),
      { compare: (a, b) => b.rank - a.rank },
    );
    expect(rows.map((row) => row.id)).toEqual(ids);
  });

  it("keeps rows that compare equal in chunk order", async () => {
    const rows = await selectInChunks(itemIds(200), byIds, { compare: () => 0 });
    expect(rows.map((row) => row.id)).toEqual(itemIds(200));
  });

  it("returns an empty array without querying for an empty list", async () => {
    let calls = 0;
    const rows = await selectInChunks([], (chunk: string[]) => {
      calls += 1;
      return byIds(chunk);
    });
    expect(rows).toEqual([]);
    expect(calls).toBe(0);
  });

  it("rejects a size that is not a positive integer", async () => {
    await expect(selectInChunks(itemIds(5), byIds, { size: 0 })).rejects.toThrow(RangeError);
    await expect(selectInChunks(itemIds(5), byIds, { size: 2.5 })).rejects.toThrow(RangeError);
  });

  it("joins chunks that each return hundreds of thousands of rows", async () => {
    const perChunk = 300_000;
    const rows = await selectInChunks(itemIds(180), async (chunk) =>
      Promise.resolve(Array.from({ length: perChunk }, (_, index) => `${chunk[0] ?? ""}:${String(index)}`)),
    );
    expect(rows).toHaveLength(2 * perChunk);
  });
});
