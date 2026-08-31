import "server-only";
import * as schema from "./schema";
import { createDbClient, type DbClient } from "./client";

/**
 * Lazily-created database client (see ./client.ts):
 * Neon over HTTP when DATABASE_URL is set; embedded PGlite in local development otherwise.
 * Importing this module never connects — only the first query does (safe at build time).
 */
const globalForDb = globalThis as unknown as { __deebDb?: DbClient };

function getDb(): DbClient {
  if (!globalForDb.__deebDb) globalForDb.__deebDb = createDbClient();
  return globalForDb.__deebDb;
}

export const db: DbClient = new Proxy({} as DbClient, {
  get(_target, prop, receiver) {
    const real = getDb();
    const value = Reflect.get(real, prop, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
export type Db = DbClient;
