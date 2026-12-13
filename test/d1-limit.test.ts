import { inArray, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { rejectionText } from "./support/error-text.js";
import { db, itemIds, itemRows, items, resetItems } from "./support/items.js";

const TOO_MANY_VARIABLES = /too many SQL variables/;

beforeEach(async () => {
  await resetItems(1000);
});

describe("the D1 limit these helpers work around", () => {
  it("accepts exactly 100 bound parameters", async () => {
    const rows = await db.select().from(items).where(inArray(items.id, itemIds(100)));
    expect(rows).toHaveLength(100);
  });

  it("refuses 101 bound parameters", async () => {
    const message = await rejectionText(
      db.select().from(items).where(inArray(items.id, itemIds(101))),
    );
    expect(message).toMatch(TOO_MANY_VARIABLES);
  });

  it("refuses a plain 1,000 id inArray", async () => {
    const message = await rejectionText(
      db.select().from(items).where(inArray(items.id, itemIds(1000))),
    );
    expect(message).toMatch(TOO_MANY_VARIABLES);
  });

  it("refuses a plain 500 row insert", async () => {
    await resetItems();
    const message = await rejectionText(db.insert(items).values(itemRows(500)));
    expect(message).toMatch(TOO_MANY_VARIABLES);
  });

  it("refuses SQL text over 100,000 bytes, while long bound values pass", async () => {
    await resetItems();
    const inline = Array.from({ length: 30 }, (_, rank) => ({
      id: `inline_${String(rank)}`,
      name: sql.raw(`'${"x".repeat(4000)}'`),
      rank,
    }));
    expect(await rejectionText(db.insert(items).values(inline))).toMatch(/too long|TOOBIG/);
    const bound = itemRows(2).map((row) => ({ ...row, name: "y".repeat(80_000) }));
    await db.insert(items).values(bound);
  });
});
