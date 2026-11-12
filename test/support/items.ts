import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const items = sqliteTable("items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  rank: integer("rank").notNull(),
});

export type ItemRow = typeof items.$inferInsert;

export const db = drizzle(env.DB);

export function itemIds(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `item_${String(index).padStart(4, "0")}`);
}

export function itemRows(count: number): ItemRow[] {
  return itemIds(count).map((id, index) => ({ id, name: `Item ${String(index)}`, rank: index }));
}

/** Drops and recreates the table, then fills it with `count` rows using D1's own batch. */
export async function resetItems(count = 0): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DROP TABLE IF EXISTS items"),
    env.DB.prepare(
      "CREATE TABLE items (id text PRIMARY KEY NOT NULL, name text NOT NULL, rank integer NOT NULL CHECK (rank >= 0))",
    ),
  ]);
  const insert = env.DB.prepare("INSERT INTO items (id, name, rank) VALUES (?, ?, ?)");
  const rows = itemRows(count);
  if (rows.length > 0) {
    await env.DB.batch(rows.map((row) => insert.bind(row.id, row.name, row.rank)));
  }
}

export async function countItems(): Promise<number> {
  const row = await env.DB.prepare("SELECT count(*) AS total FROM items").first<{ total: number }>();
  return row?.total ?? 0;
}
