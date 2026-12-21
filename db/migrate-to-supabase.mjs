import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import fs from "node:fs";

const envText = fs.readFileSync("D:/edupulse/.env.local", "utf8");
const dbUrlMatch = envText.match(/^DATABASE_URL=(.+)$/m);
if (!dbUrlMatch) throw new Error("DATABASE_URL not found in .env.local");

const sqlite = new DatabaseSync("D:/edupulse/.data/edupulse.db");
const pool = new pg.Pool({
  connectionString: dbUrlMatch[1].trim(),
  ssl: { rejectUnauthorized: false },
});

await pool.query(`
  CREATE TABLE IF NOT EXISTS organizations (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'Asia/Almaty'
  );
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    org_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY,
    org_id INTEGER NOT NULL,
    teacher_id INTEGER,
    name TEXT NOT NULL,
    capacity INTEGER NOT NULL DEFAULT 15
  );
  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY,
    org_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    teacher_id INTEGER,
    title TEXT NOT NULL,
    room TEXT,
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PLANNED'
  );
`);

const orgs = sqlite.prepare("SELECT id, name, slug, timezone FROM organizations").all();
for (const o of orgs) {
  await pool.query(
    "INSERT INTO organizations (id, name, slug, timezone) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING",
    [o.id, o.name, o.slug, o.timezone]
  );
}

const users = sqlite.prepare("SELECT id, org_id, role, full_name, email, password_hash, is_active FROM users").all();
for (const u of users) {
  await pool.query(
    "INSERT INTO users (id, org_id, role, full_name, email, password_hash, is_active) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING",
    [u.id, u.org_id, u.role, u.full_name, u.email, u.password_hash, u.is_active]
  );
}

const groups = sqlite.prepare("SELECT id, org_id, teacher_id, name, capacity FROM groups").all();
for (const g of groups) {
  await pool.query(
    "INSERT INTO groups (id, org_id, teacher_id, name, capacity) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING",
    [g.id, g.org_id, g.teacher_id, g.name, g.capacity]
  );
}

const schedules = sqlite.prepare("SELECT id, org_id, group_id, teacher_id, title, room, starts_at, ends_at, status FROM schedules").all();
for (const s of schedules) {
  await pool.query(
    "INSERT INTO schedules (id, org_id, group_id, teacher_id, title, room, starts_at, ends_at, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
    [s.id, s.org_id, s.group_id, s.teacher_id, s.title, s.room, s.starts_at, s.ends_at, s.status]
  );
}

console.log(JSON.stringify({ ok: true, orgs: orgs.length, users: users.length, groups: groups.length, schedules: schedules.length }));
await pool.end();
