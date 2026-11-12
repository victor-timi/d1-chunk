import { inArray, sql } from "drizzle-orm";
import { batchInChunks } from "d1-chunk";
import { beforeEach, describe, expect, it } from "vitest";
import { countItems, db, itemIds, items, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems(1000);
});

describe("batchInChunks", () => {
  it("deletes 1,000 ids in one atomic batch", async () => {
    const statements = await batchInChunks(db, itemIds(1000), (chunk) =>
      db.delete(items).where(inArray(items.id, chunk)),
    );
    expect(statements).toBe(12);
    expect(await countItems()).toBe(0);
  });

  it("updates 1,000 ids and drops repeated ones", async () => {
    const ids = itemIds(1000);
    const statements = await batchInChunks(
      db,
      [...ids, ...ids],
      (chunk) => db.update(items).set({ name: "renamed" }).where(inArray(items.id, chunk)),
      { size: 99 },
    );
    expect(statements).toBe(11);
    const renamed = await db.select().from(items).where(sql`${items.name} = 'renamed'`);
    expect(renamed).toHaveLength(1000);
  });

  it("rolls back earlier chunks when a later one fails", async () => {
    const run = batchInChunks(db, itemIds(1000), (chunk, index) =>
      index === 5
        ? db.update(items).set({ rank: -1 }).where(inArray(items.id, chunk))
        : db.delete(items).where(inArray(items.id, chunk)),
    );
    await expect(run).rejects.toThrow(/CHECK constraint failed/);
    expect(await countItems()).toBe(1000);
  });

  it("runs nothing for an empty list", async () => {
    let built = 0;
    const statements = await batchInChunks(db, [], (chunk: string[]) => {
      built += 1;
      return db.delete(items).where(inArray(items.id, chunk));
    });
    expect(statements).toBe(0);
    expect(built).toBe(0);
  });
});
