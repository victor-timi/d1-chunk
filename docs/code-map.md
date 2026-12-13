---
type: code-map
updated: 2026-12-13
---

# Code map

Where everything lives. Check here before adding a helper, and add every new module in the same change.

## Public API (`src/index.ts` is the only entry)

| Export | File | What it does |
|---|---|---|
| `selectInChunks` | `src/select-in-chunks.ts` | Runs a read per chunk of distinct ids and joins the rows, with an optional stable sort |
| `insertInChunks` | `src/insert-in-chunks.ts` | Multi-row inserts under both D1 limits in one atomic batch; `build` for upserts |
| `insertReturningInChunks` | `src/insert-in-chunks.ts` | The same for `returning()`, resolving to the returned rows |
| `batchInChunks` | `src/batch-in-chunks.ts` | One update or delete per chunk of distinct items in one atomic batch |
| `d1BatchInChunks`, `placeholders` | `src/raw-d1.ts` | The batch helper and `?, ?` lists for the raw `D1Database` binding |
| `chunk` | `src/chunk.ts` | Splits an array into consecutive arrays of at most `size` |
| `rowsPerStatement` | `src/rows-per-statement.ts` | Rows per statement for a fixed parameter count per row |
| `D1_MAX_PARAMETERS`, `D1_MAX_STATEMENT_BYTES`, `DEFAULT_CHUNK_SIZE` | `src/limits.ts` | D1's limits and the default id chunk size |
| Types (`D1BatchDatabase`, `D1InsertDatabase`, `BatchStatement`, `BuildInsert`) | `src/types.ts` | The database parts the helpers need and the `build` callback type |

## Internal modules

| Module | File | Used by |
|---|---|---|
| `planInsert` | `src/plan-insert.ts` | Both insert helpers: measures the budget and groups rows into statements |
| `measure`, `rowCost` | `src/measure-insert.ts` | `planInsert`: parameters and SQL bytes of a statement and of one row |
| `packByCost` | `src/pack-by-cost.ts` | `planInsert`: greedy grouping under a parameter and byte budget |
| `uniqueChunks` | `src/unique-chunks.ts` | Reads and batches: drops repeated items, then chunks |
| `runBatch`, `batchResults` | `src/run-batch.ts` | Every write: one `db.batch`, count or results |
| `assertPositiveInteger` | `src/assert-positive-integer.ts` | Every size and budget option, with the option's name in the error |

## Tests (`test/`, run on a real local D1 through `@cloudflare/vitest-plugin`)

| File | Covers |
|---|---|
| `d1-limit.test.ts` | The D1 limits themselves: 100 parameters and 100,000 bytes of SQL text |
| `select-in-chunks.test.ts`, `insert-in-chunks.test.ts`, `insert-returning-in-chunks.test.ts`, `batch-in-chunks.test.ts`, `raw-d1.test.ts`, `chunk.test.ts` | One public helper each |
| `support/items.ts` | The `items` table, its rows and reset helpers |
| `support/batch-spy.ts` | A database whose `batch` records statement counts and SQL bytes |
| `support/error-text.ts` | The full message chain of a rejected promise |

## Tooling

| Command | What it runs |
|---|---|
| `make verify` | The gate, exactly what CI runs: lint, typecheck, tests, build, `publint`, `attw`, pack |
| `make guards` | Lint, typecheck and tests |
| `make drizzle-versions` | Typecheck and tests on Drizzle 0.36.4, 0.45.4 and 1.0.0-rc.6 |
| `.github/workflows/release.yml` | Publishes to npm with provenance when a GitHub release is published |
