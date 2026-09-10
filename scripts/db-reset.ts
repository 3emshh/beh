/**
 * Wipe the development database, re-apply every migration and re-seed it.
 *
 *   npm run db:reset
 *
 * Why this exists: `npm run db:seed` is deliberately idempotent AND refuses to
 * run once any order exists, so a development database that has been used for
 * testing drifts (orders left behind, variants at stock 0) and cannot be
 * brought back to a known state by seeding again. This gives that state back
 * in one command.
 *
 * It DROPS EVERYTHING: the `public` schema (all tables and their data) and the
 * `drizzle` schema (the applied-migrations bookkeeping). It is a development
 * tool, and it refuses to touch anything that does not look like a local
 * database:
 *
 * - refuses when NODE_ENV is "production";
 * - refuses when the host is not localhost / 127.0.0.1 / ::1;
 * - both refusals can be overridden with DB_RESET_FORCE=1, which is there for
 *   a deliberate staging reset and should never appear in a script.
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sql } from "drizzle-orm";
import postgres from "postgres";

config({ path: [".env.local", ".env"], quiet: true });

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function assertLocal(url: string): { host: string; database: string } {
  const parsed = new URL(url);
  const host = parsed.hostname;
  const database = parsed.pathname.replace(/^\//, "") || "(default)";
  const forced = process.env.DB_RESET_FORCE === "1";

  if (process.env.NODE_ENV === "production" && !forced) {
    throw new Error(
      "db:reset refuses to run with NODE_ENV=production. This command deletes every row.",
    );
  }
  if (!LOCAL_HOSTS.has(host) && !forced) {
    throw new Error(
      `db:reset refuses to run against a non-local host (${host}). This command deletes every row. ` +
        "Set DB_RESET_FORCE=1 only if you really mean to wipe that database.",
    );
  }
  return { host, database };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local (see the README).");
  }

  const { host, database } = assertLocal(url);
  console.log(`db:reset -> ${database} on ${host}: dropping, migrating, seeding.`);

  const client = postgres(url, { max: 1 });
  try {
    const db = drizzle(client);

    // Both schemas go: `public` holds the tables, `drizzle` holds the record of
    // which migrations ran. Dropping only `public` would leave the migrator
    // believing everything was already applied.
    await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
    await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
    await db.execute(sql`CREATE SCHEMA public`);
    console.log("  schemas dropped and public recreated");

    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("  migrations applied");
  } finally {
    await client.end();
  }

  // The seed opens its own connection through src/db, which reads DATABASE_URL
  // at import time — so it is imported only now, after the schema exists.
  const { db } = await import("../src/db");
  const { seed } = await import("../src/db/seed");
  const result = await seed(db);
  console.log("  seed done:", JSON.stringify(result));

  const [counts] = await db.execute<{
    wilayas: string;
    activeWilayas: string;
    activeRates: string;
    communes: string;
    products: string;
    variants: string;
    orders: string;
  }>(sql`
    SELECT (SELECT count(*) FROM wilaya) AS wilayas,
           (SELECT count(*) FROM wilaya WHERE active) AS "activeWilayas",
           (SELECT count(*) FROM shipping_rate WHERE active) AS "activeRates",
           (SELECT count(*) FROM commune) AS communes,
           (SELECT count(*) FROM product) AS products,
           (SELECT count(*) FROM variant) AS variants,
           (SELECT count(*) FROM "order") AS orders
  `);
  console.log("  totals:", JSON.stringify(counts));
  console.log("db:reset done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
