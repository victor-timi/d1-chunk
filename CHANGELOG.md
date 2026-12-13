# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-13

### Added

- `insertInChunks` also keeps every statement under D1's 100,000 byte SQL text limit, measured per row, with a `maxStatementBytes` option. Rows with long inline `sql` values no longer fail with `SQLITE_TOOBIG`.
- `insertInChunks` takes a `build` option for upserts such as `onConflictDoNothing()` and `onConflictDoUpdate()`. Values the upsert adds are counted against every statement.
- `insertReturningInChunks` chunks inserts that use `returning()` and resolves to the returned rows in statement order.
- A clear `RangeError` when an upsert's own values leave no room for rows.
- `D1_MAX_STATEMENT_BYTES`, `BuildInsert` and `BatchStatement` exports.
- CI tests on Drizzle 0.36, 0.45 and 1.0-rc.
- Releases publish from GitHub Actions through npm trusted publishing, with provenance.

### Fixed

- `selectInChunks` no longer overflows the call stack when one chunk returns hundreds of thousands of rows.
- Invalid `maxParameters` and `maxStatementBytes` values name the option in the error.

## [0.1.0] - 2026-11-12

### Added

- `selectInChunks` runs a query per chunk of distinct ids and joins the rows, with an optional stable sort.
- `insertInChunks` splits multi-row Drizzle inserts by measured or declared parameters per row and runs them in one atomic `db.batch`.
- `batchInChunks` builds one update or delete per chunk of ids and runs them in one atomic `db.batch`.
- `d1BatchInChunks` and `placeholders` for the raw `D1Database` binding.
- `chunk`, `rowsPerStatement`, `D1_MAX_PARAMETERS` and `DEFAULT_CHUNK_SIZE`.
