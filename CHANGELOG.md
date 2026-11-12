# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-12

### Added

- `selectInChunks` runs a query per chunk of distinct ids and joins the rows, with an optional stable sort.
- `insertInChunks` splits multi-row Drizzle inserts by measured or declared parameters per row and runs them in one atomic `db.batch`.
- `batchInChunks` builds one update or delete per chunk of ids and runs them in one atomic `db.batch`.
- `d1BatchInChunks` and `placeholders` for the raw `D1Database` binding.
- `chunk`, `rowsPerStatement`, `D1_MAX_PARAMETERS` and `DEFAULT_CHUNK_SIZE`.
