import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import bcrypt from "bcryptjs";

const db = new DatabaseSync("D:/edupulse/.data/edupulse.db");

function genPassword(len = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "";
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

const users = db
  .prepare("SELECT id, role, full_name, email FROM users WHERE is_active = 1 ORDER BY role, id")
  .all();

const upd = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?");
const lines = [
  "# EDUPULSE — УЧЁТНЫЕ ДАННЫЕ ПОЛЬЗОВАТЕЛЕЙ",
  "",
  "| ID | Роль | ФИО | Email | Пароль |",
  "|---|---|---|---|---|",
];

for (const u of users) {
  const pw = genPassword(12);
  const hash = bcrypt.hashSync(pw, 8);
  upd.run(hash, u.id);
  lines.push(`| ${u.id} | ${u.role} | ${u.full_name} | \`${u.email}\` | \`${pw}\` |`);
}

fs.mkdirSync("D:/edupulse/artifacts", { recursive: true });
fs.writeFileSync("D:/edupulse/artifacts/CREDENTIALS.md", lines.join("\n"), "utf8");
console.log(JSON.stringify({ ok: true, updatedUsers: users.length, file: "D:/edupulse/artifacts/CREDENTIALS.md" }));
