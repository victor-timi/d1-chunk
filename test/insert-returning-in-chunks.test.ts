import { insertInChunks, insertReturningInChunks } from "d1-chunk";
import { beforeEach, describe, expect, it } from "vitest";
import { countItems, db, itemRows, items, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems();
});

describe("insertReturningInChunks", () => {
  it("returns every inserted row in input order", async () => {
    const rows = itemRows(500);
    const saved = await insertReturningInChunks(db, items, rows, (chunk) =>
      db.insert(items).values(chunk).returning({ id: items.id }),
    );
    expect(saved.map((row) => row.id)).toEqual(rows.map((row) => row.id));
  });

  it("returns only the rows an upsert wrote", async () => {
    await insertInChunks(db, items, itemRows(10));
    const saved = await insertReturningInChunks(db, items, itemRows(500), (chunk) =>
      db.insert(items).values(chunk).onConflictDoNothing().returning({ id: items.id }),
    );
    expect(saved).toHaveLength(490);
    expect(await countItems()).toBe(500);
  });

  it("rolls back every row when one row fails", async () => {
    const rows = itemRows(200);
    rows[150] = { id: "bad", name: "Bad", rank: -1 };
    await expect(
      insertReturningInChunks(db, items, rows, (chunk) =>
        db.insert(items).values(chunk).returning({ id: items.id }),
      ),
    ).rejects.toThrow(/CHECK constraint failed/);
    expect(await countItems()).toBe(0);
  });

  it("does nothing for an empty list", async () => {
    expect(
      await insertReturningInChunks(db, items, [], (chunk) =>
        db.insert(items).values(chunk).returning({ id: items.id }),
      ),
    ).toEqual([]);
  });
});
