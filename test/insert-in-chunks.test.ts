import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { insertInChunks } from "d1-chunk";
import { beforeEach, describe, expect, it } from "vitest";
import { countItems, db, itemRows, items, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems();
});

function countingDb() {
  const sizes: number[] = [];
  const spy = {
    insert: db.insert.bind(db),
    batch: ((statements) => {
      sizes.push(statements.length);
      return db.batch(statements);
    }) as typeof db.batch,
  };
  return { spy, sizes };
}

describe("insertInChunks", () => {
  it("inserts 500 rows that a single insert refuses", async () => {
    const statements = await insertInChunks(db, items, itemRows(500));
    expect(statements).toBe(Math.ceil(500 / 33));
    expect(await countItems()).toBe(500);
  });

  it("runs every chunk in one batch call", async () => {
    const { spy, sizes } = countingDb();
    await insertInChunks(spy, items, itemRows(500));
    expect(sizes).toEqual([16]);
  });

  it("rolls back every row when one row fails", async () => {
    const rows = itemRows(500);
    rows[480] = { id: "bad", name: "Bad", rank: -1 };
    await expect(insertInChunks(db, items, rows)).rejects.toThrow(/CHECK constraint failed/);
    expect(await countItems()).toBe(0);
  });

  it("fits rows to columnsPerRow when it is given", async () => {
    const statements = await insertInChunks(db, items, itemRows(500), { columnsPerRow: 5 });
    expect(statements).toBe(25);
    expect(await countItems()).toBe(500);
  });

  it("respects a lower maxParameters", async () => {
    const statements = await insertInChunks(db, items, itemRows(90), { maxParameters: 30 });
    expect(statements).toBe(9);
    expect(await countItems()).toBe(90);
  });

  it("counts JS-side defaults as parameters", async () => {
    const tagged = sqliteTable("tagged", {
      id: integer("id").primaryKey(),
      label: text("label").notNull().default("none"),
      note: text("note").$defaultFn(() => "auto"),
    });
    await db.run(sql`DROP TABLE IF EXISTS tagged`);
    await db.run(sql`CREATE TABLE tagged (id integer PRIMARY KEY, label text NOT NULL, note text)`);
    const rows = Array.from({ length: 200 }, (_, id) => ({ id }));
    expect(await insertInChunks(db, tagged, rows)).toBe(Math.ceil(200 / 33));
    const saved = await db.select().from(tagged).all();
    expect(saved).toHaveLength(200);
    expect(saved[0]).toEqual({ id: 0, label: "none", note: "auto" });
  });

  it("does nothing for an empty list", async () => {
    const { spy, sizes } = countingDb();
    expect(await insertInChunks(spy, items, [])).toBe(0);
    expect(sizes).toEqual([]);
  });

  it("refuses a row that cannot fit in one statement", async () => {
    await expect(
      insertInChunks(db, items, itemRows(3), { maxParameters: 2 }),
    ).rejects.toThrow(/binds 3 parameters/);
    await expect(
      insertInChunks(db, items, itemRows(3), { columnsPerRow: 101 }),
    ).rejects.toThrow(RangeError);
  });
});
