/**
 * Local development database: starts an embedded PostgreSQL (real binaries
 * from the `embedded-postgres` package) whose user / password / port / database
 * are taken from DATABASE_URL. Data lives in ./.pgdata (gitignored).
 *
 *   npm run db:local        # keep this terminal open
 *   npm run db:migrate      # in another terminal
 *   npm run db:seed
 *
 * Ctrl+C performs a fast shutdown (`pg_ctl -m fast stop` on Windows, where
 * embedded-postgres' own stop() would `taskkill /f` the postmaster; the
 * SIGINT that embedded-postgres sends elsewhere is already a fast shutdown).
 */
import { config } from "dotenv";
import EmbeddedPostgres from "embedded-postgres";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

config({ path: [".env.local", ".env"], quiet: true });

export interface LocalDbConfig {
  user: string;
  password: string;
  host: string;
  port: number;
  database: string;
}

/** Parse a `postgres://user:password@host:port/database` URL. */
export function parseDatabaseUrl(url: string): LocalDbConfig {
  const u = new URL(url);
  if (!/^postgres(ql)?:$/.test(u.protocol)) {
    throw new Error(`DATABASE_URL must start with postgres:// (got ${u.protocol})`);
  }
  const database = decodeURIComponent(u.pathname.replace(/^\//, ""));
  if (!database) throw new Error("DATABASE_URL has no database name.");
  return {
    user: decodeURIComponent(u.username || "postgres"),
    password: decodeURIComponent(u.password || "password"),
    host: u.hostname || "localhost",
    port: u.port ? Number.parseInt(u.port, 10) : 5432,
    database,
  };
}

export const PGDATA_DIR = path.resolve(process.cwd(), ".pgdata");

// While stopping, embedded-postgres' internal pg client reports the dropped
// connection (57P01 / ECONNRESET / "Connection terminated unexpectedly")
// through onError; that is expected noise, not a failure.
let shuttingDown = false;

/**
 * Start (and initialise on first run) the embedded cluster and make sure the
 * database from DATABASE_URL exists. Returns the running instance.
 */
export async function startLocalPostgres(cfg: LocalDbConfig, quiet = false): Promise<EmbeddedPostgres> {
  const pg = new EmbeddedPostgres({
    databaseDir: PGDATA_DIR,
    user: cfg.user,
    password: cfg.password,
    port: cfg.port,
    persistent: true,
    // Windows initdb would otherwise pick the system locale (WIN1252) and reject
    // Arabic text. Force UTF-8 + ICU collation (French), libc locale C.
    initdbFlags: ["--encoding=UTF8", "--locale=C", "--locale-provider=icu", "--icu-locale=fr"],
    onLog: quiet ? () => undefined : (m) => process.stdout.write(m),
    onError: (e) => {
      if (!shuttingDown) console.error(e);
    },
  });

  if (!existsSync(path.join(PGDATA_DIR, "PG_VERSION"))) {
    console.log(`Initialising a new PostgreSQL cluster in ${PGDATA_DIR} ...`);
    await pg.initialise();
  }

  try {
    await pg.start();
  } catch (err) {
    // embedded-postgres rejects with `undefined` when postgres exits early.
    const detail = err instanceof Error ? `: ${err.message}` : "";
    throw new Error(
      `PostgreSQL failed to start on port ${cfg.port}${detail}. ` +
        `See the log above. Is another instance already running on that port, ` +
        `or is ${path.join(PGDATA_DIR, "postmaster.pid")} stale from a previous crash?`,
    );
  }

  try {
    await pg.createDatabase(cfg.database);
    console.log(`Created database "${cfg.database}".`);
  } catch (err) {
    // 42P04 = duplicate_database
    const e = err as { code?: string; message?: string };
    if (e?.code !== "42P04" && !/already exists/i.test(e?.message ?? "")) {
      await pg.stop();
      throw err;
    }
  }

  return pg;
}

/**
 * Path to pg_ctl.exe from the binaries package embedded-postgres installs on
 * Windows (its exports map only exposes dist/index.js, which exports the
 * paths). Returns null elsewhere or when the package cannot be loaded.
 */
async function findPgCtl(): Promise<string | null> {
  if (process.platform !== "win32") return null;
  try {
    const bin = await import("@embedded-postgres/windows-x64");
    return existsSync(bin.pg_ctl) ? bin.pg_ctl : null;
  } catch {
    return null;
  }
}

/** `pg_ctl -m fast stop`, waiting up to 30 s. Resolves true on a clean stop. */
function pgCtlStop(pgCtl: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(pgCtl, ["-D", PGDATA_DIR, "-m", "fast", "-w", "-t", "30", "stop"], {
      stdio: "inherit",
    });
    child.on("error", () => resolve(false));
    child.on("exit", (code) => resolve(code === 0));
  });
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
  }
  const cfg = parseDatabaseUrl(url);
  if (!["localhost", "127.0.0.1", "::1"].includes(cfg.host)) {
    console.warn(`Warning: DATABASE_URL host is "${cfg.host}"; the embedded server only listens locally.`);
  }

  const pg = await startLocalPostgres(cfg);

  console.log("");
  console.log(`PostgreSQL ready on postgres://${cfg.user}:****@${cfg.host}:${cfg.port}/${cfg.database}`);
  console.log(`Data directory: ${PGDATA_DIR}`);
  console.log("Press Ctrl+C to stop.");

  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\nStopping PostgreSQL ...");
    const pgCtl = await findPgCtl();
    const stopped = pgCtl ? await pgCtlStop(pgCtl) : false;
    // Fallback only: embedded-postgres' stop() registers its 'exit' listener
    // on the child it spawned, so it must not be called after a successful
    // pg_ctl stop (the child has already exited and it would hang).
    if (!stopped) await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Keep the event loop alive while the server runs.
  setInterval(() => undefined, 1 << 30);
}

// Run only when executed directly (tsx scripts/db-local.ts), not when imported.
const isDirectRun = path.basename(process.argv[1] ?? "") === "db-local.ts";
if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
