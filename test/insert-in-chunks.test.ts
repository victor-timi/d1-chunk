import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { insertInChunks } from "d1-chunk";
import { beforeEach, describe, expect, it } from "vitest";
import { batchSpy } from "./support/batch-spy.js";
import { countItems, db, itemRows, items, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems();
});

describe("insertInChunks", () => {
  it("inserts 500 rows that a single insert refuses", async () => {
    const statements = await insertInChunks(db, items, itemRows(500));
    expect(statements).toBe(Math.ceil(500 / 33));
    expect(await countItems()).toBe(500);
  });

  it("runs every chunk in one batch call", async () => {
    const { spy, sizes } = batchSpy();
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
    const { spy, sizes } = batchSpy();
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

  it("splits on SQL length when inline values make rows long", async () => {
    const rows = Array.from({ length: 50 }, (_, rank) => ({
      id: `inline_${String(rank)}`,
      name: sql.raw(`'${"x".repeat(5000)}'`),
      rank,
    }));
    const statements = await insertInChunks(db, items, rows);
    expect(statements).toBeGreaterThanOrEqual(3);
    expect(await countItems()).toBe(50);
  });

  it("fills each statement close to D1's 100,000 byte limit without passing it", async () => {
    const { spy, sqlBytes } = batchSpy();
    const rows = Array.from({ length: 60 }, (_, rank) => ({
      id: `inline_${String(rank)}`,
      name: sql.raw(`'${"x".repeat(3000)}'`),
      rank,
    }));
    await insertInChunks(spy, items, rows);
    const full = sqlBytes.slice(0, -1);
    expect(full.length).toBeGreaterThan(0);
    expect(Math.max(...sqlBytes)).toBeLessThanOrEqual(100_000);
    expect(Math.min(...full)).toBeGreaterThan(100_000 - 3100);
    expect(await countItems()).toBe(60);
  });

  it("names the option when a budget is not a positive integer", async () => {
    await expect(
      insertInChunks(db, items, itemRows(3), { maxStatementBytes: 0 }),
    ).rejects.toThrow(/maxStatementBytes must be a positive integer/);
    await expect(
      insertInChunks(db, items, itemRows(3), { maxParameters: 1.5 }),
    ).rejects.toThrow(/maxParameters must be a positive integer/);
  });

  it("names the problem when build leaves no room for rows", async () => {
    await expect(
      insertInChunks(db, items, itemRows(3), {
        maxParameters: 2,
        build: (chunk) =>
          db
            .insert(items)
            .values(chunk)
            .onConflictDoUpdate({ target: items.id, set: { name: "Updated", rank: 7 } }),
      }),
    ).rejects.toThrow(/leaves no room for rows/);
  });

  it("respects a lower maxStatementBytes", async () => {
    const statements = await insertInChunks(db, items, itemRows(90), { maxStatementBytes: 200 });
    expect(statements).toBe(Math.ceil(90 / 13));
    expect(await countItems()).toBe(90);
  });

  it("refuses a row whose SQL alone is too long", async () => {
    const rows = [{ id: "huge", name: sql.raw(`'${"x".repeat(120_000)}'`), rank: 1 }];
    await expect(insertInChunks(db, items, rows)).rejects.toThrow(/bytes of SQL/);
  });

  it("builds each chunk with build, so conflicts can be skipped", async () => {
    await insertInChunks(db, items, itemRows(500));
    const statements = await insertInChunks(db, items, itemRows(500), {
      build: (chunk) => db.insert(items).values(chunk).onConflictDoNothing(),
    });
    expect(statements).toBe(Math.ceil(500 / 33));
    expect(await countItems()).toBe(500);
  });

  it("counts an upsert's set values against every statement", async () => {
    await insertInChunks(db, items, itemRows(90));
    const statements = await insertInChunks(db, items, itemRows(90), {
      maxParameters: 30,
      build: (chunk) =>
        db
          .insert(items)
          .values(chunk)
          .onConflictDoUpdate({ target: items.id, set: { name: "Updated", rank: 7 } }),
    });
    expect(statements).toBe(Math.ceil(90 / 9));
    const saved = await db.select().from(items).all();
    expect(saved.every((row) => row.name === "Updated" && row.rank === 7)).toBe(true);
  });
});
