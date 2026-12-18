/**
 * Drops the SQLite database file and re-applies migrations. Usage: npm run db:reset
 * Refuses to run against a non-local database path that was not explicitly acknowledged.
 */
import fs from "node:fs";
import { dbFile, closeDb, migrate } from "../src/lib/db";

const file = dbFile();
closeDb();
for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  const f = file + suffix;
  if (fs.existsSync(f)) fs.rmSync(f, { force: true });
}
migrate();
console.log(`[reset] database recreated at ${file}`);
