/**
 * Applies pending SQL migrations. Usage: npm run db:migrate
 */
import { migrate, dbFile } from "../src/lib/db";

const applied = migrate();
console.log(`[migrate] db=${dbFile()}`);
console.log(applied.length ? `[migrate] applied: ${applied.join(", ")}` : "[migrate] nothing to apply");
