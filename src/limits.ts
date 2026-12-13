/** The most bound parameters Cloudflare D1 accepts in one statement. */
export const D1_MAX_PARAMETERS = 100;

/** The longest SQL text D1 accepts in one statement, in bytes. Bound values do not count. */
export const D1_MAX_STATEMENT_BYTES = 100_000;

/** Default ids per `IN (...)` list, leaving ten parameters for the rest of the query. */
export const DEFAULT_CHUNK_SIZE = 90;
