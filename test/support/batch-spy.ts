import type { BatchStatement } from "d1-chunk";
import { db } from "./items.js";

const encoder = new TextEncoder();

function showsSql(statement: unknown): statement is BatchStatement {
  return typeof statement === "object" && statement !== null && "toSQL" in statement;
}

/**
 * The test database with `batch` recorded: how many statements each batch held
 * and the SQL text length of every statement, in bytes.
 */
export function batchSpy() {
  const sizes: number[] = [];
  const sqlBytes: number[] = [];
  const spy = {
    insert: db.insert.bind(db),
    batch: ((statements) => {
      sizes.push(statements.length);
      for (const statement of statements) {
        if (showsSql(statement)) {
          sqlBytes.push(encoder.encode(statement.toSQL().sql).length);
        }
      }
      return db.batch(statements);
    }) as typeof db.batch,
  };
  return { spy, sizes, sqlBytes };
}
