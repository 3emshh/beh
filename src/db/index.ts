/**
 * Database client (postgres-js + Drizzle).
 *
 * SERVER ONLY: import this module from server components, route handlers,
 * server actions and scripts. Never from client components: it reads
 * DATABASE_URL and opens TCP connections. (The `server-only` package is not
 * installed; this comment is the guard.)
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and run `npm run db:local` for a local PostgreSQL.",
    );
  }
  return url;
}

function createDb() {
  const client = postgres(getDatabaseUrl(), { max: 10 });
  return drizzle(client, { schema });
}

type Db = ReturnType<typeof createDb>;

// Cache the instance on globalThis in development so Next.js HMR does not
// open a new connection pool on every reload.
const globalForDb = globalThis as unknown as { __behDb?: Db };

export const db: Db =
  globalForDb.__behDb ??
  (process.env.NODE_ENV === "production" ? createDb() : (globalForDb.__behDb = createDb()));

export type Database = typeof db;
export { schema };
