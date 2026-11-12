import { env } from "cloudflare:workers";
import { d1BatchInChunks, placeholders, selectInChunks } from "d1-chunk";
import { beforeEach, describe, expect, it } from "vitest";
import { countItems, itemIds, resetItems } from "./support/items.js";

beforeEach(async () => {
  await resetItems(1000);
});

function deleteIds(chunk: string[]) {
  return env.DB.prepare(`DELETE FROM items WHERE id IN (${placeholders(chunk.length)})`).bind(
    ...chunk,
  );
}

describe("raw D1 helpers", () => {
  it("builds one placeholder per value", () => {
    expect(placeholders(3)).toBe("?, ?, ?");
    expect(placeholders(0)).toBe("");
  });

  it("reads 1,000 ids through prepare and selectInChunks", async () => {
    const rows = await selectInChunks(itemIds(1000), async (chunk) => {
      const sqlText = `SELECT id FROM items WHERE id IN (${placeholders(chunk.length)})`;
      const result = await env.DB.prepare(sqlText).bind(...chunk).all<{ id: string }>();
      return result.results;
    });
    expect(rows).toHaveLength(1000);
  });

  it("deletes 1,000 ids in one D1 batch", async () => {
    const results = await d1BatchInChunks(env.DB, itemIds(1000), deleteIds);
    expect(results).toHaveLength(12);
    expect(results.reduce((total, result) => total + result.meta.changes, 0)).toBe(1000);
    expect(await countItems()).toBe(0);
  });

  it("rolls back the whole batch when one statement fails", async () => {
    const run = d1BatchInChunks(env.DB, itemIds(1000), (chunk, index) =>
      index === 11 ? env.DB.prepare("UPDATE items SET rank = -1") : deleteIds(chunk),
    );
    await expect(run).rejects.toThrow(/CHECK constraint failed/);
    expect(await countItems()).toBe(1000);
  });

  it("skips the batch call for an empty list", async () => {
    expect(await d1BatchInChunks(env.DB, [], deleteIds)).toEqual([]);
  });
});
