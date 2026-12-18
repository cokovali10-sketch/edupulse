import { beforeEach, describe, expect, it } from "vitest";
import { get, insert, run } from "@/lib/db";
import { getPublicPortfolio, publicDisplayName, syncProjectXp } from "@/lib/portfolio";
import { xpBalance } from "@/lib/gamification";
import { createOrg, createStudent, createUser, freshDb } from "./helpers";

describe("portfolio privacy and project XP", () => {
  let orgId: number;
  let studentId: number;
  let studentUserId: number;
  let portfolioId: number;
  const slug = "anna-test";

  beforeEach(() => {
    freshDb();
    orgId = createOrg();
    studentUserId = createUser(orgId, "anna@test.local", "STUDENT", "Анна Смирнова");
    studentId = createStudent(orgId, studentUserId);
    portfolioId = insert("INSERT INTO portfolios (student_id, slug, headline) VALUES (?, ?, 'Юный разработчик')", studentId, slug);
  });

  function addProject(title: string, status: "DRAFT" | "PUBLISHED", visible: boolean): void {
    insert(
      "INSERT INTO portfolio_projects (portfolio_id, title, status, is_visible, technologies) VALUES (?, ?, ?, ?, 'TypeScript')",
      portfolioId,
      title,
      status,
      visible ? 1 : 0,
    );
  }

  it("never exposes the full surname of a minor", () => {
    expect(publicDisplayName("Анна Смирнова")).toBe("Анна С.");
    expect(publicDisplayName("Иван Петров Сидоров")).toBe("Иван С.");
    expect(publicDisplayName("Платон")).toBe("Платон");
  });

  it("returns nothing until the portfolio is approved, then only published visible projects", () => {
    addProject("Published", "PUBLISHED", true);
    addProject("Draft", "DRAFT", true);
    addProject("Hidden", "PUBLISHED", false);
    expect(getPublicPortfolio(slug)).toBeNull();

    run("UPDATE portfolios SET is_public = 1 WHERE id = ?", portfolioId);
    const pub = getPublicPortfolio(slug);
    expect(pub).not.toBeNull();
    expect(pub!.displayName).toBe("Анна С.");
    expect(pub!.projects.map((p) => p.title)).toEqual(["Published"]);
  });

  it("awards project XP only for published visible projects and revokes on unpublish", () => {
    const base = { orgId, userId: studentUserId, projectId: 42, title: "Проект", actorId: null, actorName: null };
    expect(syncProjectXp({ ...base, reward: false }).xpAwarded).toBe(0);
    expect(xpBalance(studentUserId)).toBe(0);

    expect(syncProjectXp({ ...base, reward: true }).xpAwarded).toBe(30);
    expect(xpBalance(studentUserId)).toBe(30);
    expect(syncProjectXp({ ...base, reward: true }).xpAwarded).toBe(0);
    expect(xpBalance(studentUserId)).toBe(30);

    const revoked = syncProjectXp({ ...base, reward: false });
    expect(revoked.xpRevoked).toBe(true);
    expect(xpBalance(studentUserId)).toBe(0);
    const rows = get<{ c: number }>("SELECT COUNT(*) AS c FROM xp_transactions WHERE user_id = ?", studentUserId);
    expect(rows?.c).toBe(2); // original (revoked) + compensating entry
  });
});
