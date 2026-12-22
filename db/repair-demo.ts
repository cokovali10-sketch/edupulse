/**
 * Idempotently ensures the 5 reserved @edupulse.demo accounts exist
 * with the standard demo password hash and active status, without
 * deleting or modifying any existing non-demo data.
 */
import bcrypt from "bcryptjs";
import { get, run, insert, migrate, closeDb } from "../src/lib/db";

const DEMO_PASSWORD = "Demo1234!";

function main() {
  migrate();
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);

  let org = get<{ id: number }>("SELECT id FROM organizations WHERE is_demo = 1 LIMIT 1");
  let orgId = org?.id;
  if (!orgId) {
    orgId = insert(
      "INSERT INTO organizations (name, slug, timezone, is_demo, settings) VALUES (?, ?, ?, 1, ?)",
      "EduPulse Demo Academy",
      "edupulse-demo",
      "Asia/Almaty",
      JSON.stringify({ center: { about: "Демонстрационный образовательный центр." } }),
    );
  }

  let branch = get<{ id: number }>("SELECT id FROM branches WHERE org_id = ? LIMIT 1", orgId);
  let branchId = branch?.id;
  if (!branchId) {
    branchId = insert(
      "INSERT INTO branches (org_id, name, address, timezone) VALUES (?, ?, ?, ?)",
      orgId,
      "Главный кампус",
      "г. Кокшетау (демо)",
      "Asia/Almaty",
    );
  }

  const accounts = [
    { email: "super@edupulse.demo", role: "SUPER_ADMIN", name: "Платформа SuperAdmin", branch: null, color: "#7867FF" },
    { email: "admin@edupulse.demo", role: "ADMIN", name: "Елена Дорохова", branch: branchId, color: "#36C8E8" },
    { email: "teacher@edupulse.demo", role: "TEACHER", name: "Алексей Соколов", branch: branchId, color: "#A78BFA" },
    { email: "student@edupulse.demo", role: "STUDENT", name: "Алихан Нурланов", branch: branchId, color: "#4ADE80" },
    { email: "parent@edupulse.demo", role: "PARENT", name: "Айгуль Нурланова", branch: branchId, color: "#FB7185" },
  ];

  for (const acc of accounts) {
    const existing = get<{ id: number }>("SELECT id FROM users WHERE email = ?", acc.email);
    if (existing) {
      run(
        "UPDATE users SET password_hash = ?, role = ?, org_id = ?, branch_id = ?, is_active = 1 WHERE id = ?",
        hash,
        acc.role,
        orgId,
        acc.branch,
        existing.id,
      );
      console.log(`[repair-demo] updated ${acc.email} (${acc.role})`);
    } else {
      insert(
        "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, avatar_color, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
        orgId,
        acc.branch,
        acc.email,
        hash,
        acc.name,
        acc.role,
        acc.color,
      );
      console.log(`[repair-demo] created ${acc.email} (${acc.role})`);
    }
  }

  closeDb();
}

main();
