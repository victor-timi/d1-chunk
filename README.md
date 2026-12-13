# d1-chunk

Run Drizzle queries over any number of ids or rows on Cloudflare D1, without hitting the 100 parameter limit or the 100 KB statement limit.

```
D1_ERROR: too many SQL variables at offset 364: SQLITE_ERROR
```

D1 rejects any statement that binds more than 100 parameters. With Drizzle ORM that breaks `inArray(column, ids)` once the list passes 100 ids, and a multi-row `insert().values(rows)` once rows times columns passes 100. `d1-chunk` splits the work into statements that fit, runs writes in one atomic `db.batch`, and gives you back one result.

- Typed end to end, no `any`, zero runtime dependencies
- Inserts stay under both D1 limits: 100 bound parameters and 100,000 bytes of SQL text
- Upserts and `returning()` are chunked too, with the returned rows joined in order
- Writes stay all or nothing, because every chunk runs in a single D1 batch
- Tested against a real local D1 database through `@cloudflare/vitest-plugin`, on Drizzle 0.36, 0.45 and 1.0-rc

## Before and after

```ts
// Before, both fail once they bind more than 100 values
const rows = await db.select().from(users).where(inArray(users.id, ids));
await db.insert(events).values(manyRows);

// After
import { insertInChunks, selectInChunks } from "d1-chunk";

const rows = await selectInChunks(ids, (chunk) =>
  db.select().from(users).where(inArray(users.id, chunk)),
);
await insertInChunks(db, events, manyRows);
```

## Install

```sh
npm install d1-chunk
```

`drizzle-orm` is a peer dependency. It is only needed for the Drizzle helpers; the raw D1 helpers work without it.

## API

### `selectInChunks(ids, query, options?)`

Runs `query` once per chunk of distinct ids, in order, and joins the rows.

```ts
const rows = await selectInChunks(
  ids,
  (chunk) => db.select().from(orders).where(inArray(orders.id, chunk)),
  { size: 80, compare: (a, b) => a.createdAt - b.createdAt },
);
```

| Option | Default | What it does |
|---|---|---|
| `size` | `90` | Ids per query. The default leaves ten parameters for the rest of the `where`. Lower it if your query binds more, or binds the list twice. |
| `compare` | none | Sorts the joined rows. Each chunk is ordered on its own, so use this when the overall order matters. The sort is stable. |

Repeated ids are queried once. `query` can return any promise of an array, so it also works with `D1Database.prepare(...).all()`.

### `insertInChunks(db, table, rows, options?)`

Splits `rows` into multi-row inserts that each stay under D1's limits and runs them in one `db.batch`. If any row fails, none are written. Resolves to the number of statements run.

```ts
await insertInChunks(db, events, rows); // 500 rows of 4 columns become 20 inserts in one batch

// Upserts: build each chunk's statement yourself
await insertInChunks(db, tags, rows, {
  build: (chunk) => db.insert(tags).values(chunk).onConflictDoNothing(),
});
```

| Option | Default | What it does |
|---|---|---|
| `build` | `db.insert(table).values(chunk)` | Builds each chunk's statement. Values it adds, such as an upsert's `set`, count against every statement's budget. |
| `columnsPerRow` | measured | Parameters per row. When left out, each row is measured from the SQL Drizzle generates for it, which also counts columns filled by `.default()` and `$defaultFn()` and inline `sql` values. Setting it skips SQL length checks. |
| `maxParameters` | `100` | Parameter budget per statement. |
| `maxStatementBytes` | `100000` | SQL text budget per statement. Bound values do not count toward it; inline `sql` values do. |

### `insertReturningInChunks(db, table, rows, build, options?)`

The same chunking for inserts that return rows. Resolves to every returned row, in statement order.

```ts
const saved = await insertReturningInChunks(db, users, rows, (chunk) =>
  db.insert(users).values(chunk).onConflictDoNothing().returning({ id: users.id }),
);
```

Takes the same `columnsPerRow`, `maxParameters` and `maxStatementBytes` options.

### `batchInChunks(db, items, build, options?)`

For updates and deletes over a long id list. Builds one statement per chunk of distinct items and runs them all in one `db.batch`, so the whole change commits or rolls back together. Resolves to the number of statements run.

```ts
await batchInChunks(db, ids, (chunk) =>
  db.update(tasks).set({ archived: true }).where(inArray(tasks.id, chunk)),
);
```

`build` also receives the chunk index. `size` defaults to `90`.

For upserts, use `insertInChunks` with `build` instead: it counts each row's real parameters and SQL length.

### Raw D1 with `d1BatchInChunks(d1, items, build, options?)` and `placeholders(count)`

The same atomic batching for code that uses the `D1Database` binding directly.

```ts
import { d1BatchInChunks, placeholders } from "d1-chunk";

await d1BatchInChunks(env.DB, ids, (chunk) =>
  env.DB.prepare(`DELETE FROM sessions WHERE id IN (${placeholders(chunk.length)})`).bind(...chunk),
);
```

Resolves to the `D1Result` of each statement.

### Utilities

| Export | What it is |
|---|---|
| `chunk(items, size)` | Splits an array into consecutive arrays of at most `size` items. |
| `rowsPerStatement(parametersPerRow, maxParameters?)` | `floor(100 / parametersPerRow)`, with a clear error when a row cannot fit. |
| `D1_MAX_PARAMETERS` | `100` |
| `D1_MAX_STATEMENT_BYTES` | `100000` |
| `DEFAULT_CHUNK_SIZE` | `90` |
| `D1BatchDatabase`, `D1InsertDatabase` | The parts of a `DrizzleD1Database` the helpers need, for typing your own wrappers. |
| `BuildInsert`, `BatchStatement` | The type of a `build` callback and of the statements it may return. |

## How it works

- **Reads** are split into chunks of distinct ids and run one after another. Each query is independent, so a read over 1,000 ids is 12 small queries instead of one refused one.
- **Writes** are built as separate statements and sent through `db.batch` (or `D1Database.batch`). D1 runs a batch as a single transaction, so a failure in the last chunk rolls back the first.
- **Insert sizing** asks Drizzle for the SQL of each row, counts its parameters and the bytes of its SQL text, and packs rows greedily under both budgets. What `build` adds to a statement is measured once and reserved in every statement. A row too large on its own throws a `RangeError` before anything is sent.

## Limits

- Chunked reads are separate queries. They do not see one snapshot, and `limit`, `offset` and `orderBy` apply per chunk, not across the whole result. For a paged or ordered filter over a long list, bind the list as one JSON value instead:

  ```ts
  sql`${orders.id} in (select value from json_each(${JSON.stringify(ids)}))`
  ```

- Duplicates are removed with `Set`, so ids are compared by value and objects by reference.
- When rows are measured, `$defaultFn()` runs an extra time per row for measuring.
- A batch is still bound by D1's other limits, such as row size and queries per Worker invocation. See the [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## Background

The limit and the Drizzle side of it are tracked in [drizzle-team/drizzle-orm#2479](https://github.com/drizzle-team/drizzle-orm/issues/2479).

## Contributing

`make verify` runs the same gate as CI: lint, typecheck, tests on a real local D1, build and package checks. `make drizzle-versions` repeats the typecheck and tests on every supported Drizzle version. `docs/code-map.md` lists where everything lives.

## Licence

MIT, by Victor Timi.
