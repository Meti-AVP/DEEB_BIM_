import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database client factory.
 *
 * - Production / any env with DATABASE_URL → Neon Postgres over HTTP (Vercel-native, serverless-friendly).
 * - Local development WITHOUT DATABASE_URL → embedded PGlite (Postgres-in-WASM) stored in ./.pglite,
 *   with the SQL migrations from ./drizzle applied automatically. Zero setup for `npm run dev`.
 *
 * Both drivers expose the same Drizzle query API used throughout the app (no transactions/batch needed).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DbClient = PgDatabase<PgQueryResultHKT, typeof schema, any>;

export function hasDatabaseUrl(): boolean {
  return !!process.env.DATABASE_URL;
}

export function isEmbeddedDbAllowed(): boolean {
  return process.env.NODE_ENV !== "production" && !process.env.VERCEL;
}

export function createNeonClient(url: string): DbClient {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { neon } = require("@neondatabase/serverless") as typeof import("@neondatabase/serverless");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require("drizzle-orm/neon-http") as typeof import("drizzle-orm/neon-http");
  return drizzle({ client: neon(url), schema }) as unknown as DbClient;
}

export function createEmbeddedClient(): DbClient {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { migrate } = require("drizzle-orm/pglite/migrator") as typeof import("drizzle-orm/pglite/migrator");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("node:path") as typeof import("node:path");

  // statically scoped paths (keeps Turbopack's dynamic-require analysis happy)
  const dataDir = path.join(process.cwd(), ".pglite");
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  const raw = new PGlite(dataDir);
  const ready = raw.waitReady.then(() => migrate(drizzle({ client: raw, schema }), { migrationsFolder })).catch((e: unknown) => {
    console.error("[db] embedded migration failed", e);
    throw e;
  });

  // Every app query waits for the migrations once; afterwards it's a plain pass-through.
  const gated = new Proxy(raw, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if ((prop === "query" || prop === "exec" || prop === "transaction") && typeof value === "function") {
        return async (...args: unknown[]) => {
          await ready;
          return (value as (...a: unknown[]) => unknown).apply(target, args);
        };
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  console.info("[db] DATABASE_URL not set — using embedded PGlite at ./.pglite (development only)");
  return drizzle({ client: gated, schema }) as unknown as DbClient;
}

export function createDbClient(): DbClient {
  const url = process.env.DATABASE_URL;
  if (url) return createNeonClient(url);
  if (isEmbeddedDbAllowed()) return createEmbeddedClient();
  throw new Error("DATABASE_URL is not set. Add a Neon Postgres database in Vercel (Storage → Neon) or set it in .env.local");
}
