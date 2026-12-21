import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

type Param = string | number | bigint | null | Uint8Array | boolean | undefined | Date;

const g = globalThis as unknown as {
  __eduDb?: DatabaseSync;
  __eduDbFile?: string;
  __eduTxDepth?: number;
};

export function dbFile(): string {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  if (process.env.VERCEL) return "/tmp/edupulse.db";
  return path.join(process.cwd(), ".data", "edupulse.db");
}

export function migrationsDir(): string {
  return path.join(process.cwd(), "db", "migrations");
}

function normalize(params: Param[]): (string | number | bigint | null | Uint8Array)[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === "boolean") return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString();
    return p;
  });
}

/** Returns the process-wide SQLite handle (re-opened automatically when DATABASE_PATH changes, e.g. in tests). */
export function getDb(): DatabaseSync {
  const file = dbFile();
  if (g.__eduDb && g.__eduDbFile === file) return g.__eduDb;
  if (g.__eduDb) {
    try {
      g.__eduDb.close();
    } catch {
      /* ignore */
    }
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (process.env.VERCEL && file === "/tmp/edupulse.db" && !fs.existsSync(file)) {
    const bundledDb = path.join(process.cwd(), ".data", "edupulse.db");
    if (fs.existsSync(bundledDb)) {
      fs.copyFileSync(bundledDb, file);
    }
  }
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  g.__eduDb = db;
  g.__eduDbFile = file;
  g.__eduTxDepth = 0;
  return db;
}

export function closeDb() {
  if (g.__eduDb) {
    try {
      g.__eduDb.close();
    } catch {
      /* ignore */
    }
  }
  g.__eduDb = undefined;
  g.__eduDbFile = undefined;
}

export function all<T = Record<string, unknown>>(sql: string, ...params: Param[]): T[] {
  return getDb()
    .prepare(sql)
    .all(...(normalize(params) as never[])) as unknown as T[];
}

export function get<T = Record<string, unknown>>(sql: string, ...params: Param[]): T | undefined {
  const row = getDb()
    .prepare(sql)
    .get(...(normalize(params) as never[]));
  return row as unknown as T | undefined;
}

export function run(sql: string, ...params: Param[]): { changes: number; lastInsertRowid: number } {
  const res = getDb()
    .prepare(sql)
    .run(...(normalize(params) as never[]));
  return { changes: Number(res.changes), lastInsertRowid: Number(res.lastInsertRowid) };
}

export function insert(sql: string, ...params: Param[]): number {
  return run(sql, ...params).lastInsertRowid;
}

export function exec(sql: string) {
  getDb().exec(sql);
}

/** Runs fn inside a transaction (nested calls use savepoints). */
export function tx<T>(fn: () => T): T {
  const db = getDb();
  const depth = g.__eduTxDepth ?? 0;
  const savepoint = `sp_${depth}`;
  if (depth === 0) db.exec("BEGIN IMMEDIATE");
  else db.exec(`SAVEPOINT ${savepoint}`);
  g.__eduTxDepth = depth + 1;
  try {
    const result = fn();
    if (depth === 0) db.exec("COMMIT");
    else db.exec(`RELEASE ${savepoint}`);
    return result;
  } catch (err) {
    try {
      if (depth === 0) db.exec("ROLLBACK");
      else {
        db.exec(`ROLLBACK TO ${savepoint}`);
        db.exec(`RELEASE ${savepoint}`);
      }
    } catch {
      /* ignore rollback errors */
    }
    throw err;
  } finally {
    g.__eduTxDepth = depth;
  }
}

/** Applies pending SQL migrations from db/migrations. Idempotent. */
export function migrate(): string[] {
  const db = getDb();
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`);
  const applied = new Set(
    (db.prepare("SELECT name FROM schema_migrations").all() as { name: string }[]).map((r) => r.name),
  );
  const dir = migrationsDir();
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const done: string[] = [];
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(f);
      db.exec("COMMIT");
      done.push(f);
    } catch (e) {
      db.exec("ROLLBACK");
      throw new Error(`Migration ${f} failed: ${(e as Error).message}`);
    }
  }
  return done;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
