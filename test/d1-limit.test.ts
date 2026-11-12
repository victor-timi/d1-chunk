import { inArray } from "drizzle-orm";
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
});
