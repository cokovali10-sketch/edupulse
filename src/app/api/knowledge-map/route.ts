import { forbidden, route } from "@/lib/api";
import { all, get } from "@/lib/db";
import { childrenOfParent, isAdmin, studentOf, teacherGroupIds, teacherOf } from "@/lib/access";

export const GET = route({ permission: "courses.view" }, async (req, { user, orgId }) => {
  const reqStudentId = Number(new URL(req.url).searchParams.get("studentId")) || 0;
  const admin = isAdmin(user);

  let availableStudents: { id: number; name: string }[] = [];
  let targetStudent: { id: number; name: string } | null = null;

  if (user.role === "STUDENT") {
    const s = studentOf(user.id);
    if (s) {
      targetStudent = { id: s.id, name: s.full_name || user.name };
      availableStudents = [targetStudent];
    }
  } else if (user.role === "PARENT") {
    const kids = childrenOfParent(user.id).map((k) => ({ id: k.id, name: k.full_name || "Ученик" }));
    availableStudents = kids;
    if (reqStudentId) {
      const found = kids.find((k) => k.id === reqStudentId);
      if (!found) throw forbidden("Нет доступа к карте знаний этого ученика");
      targetStudent = found;
    } else {
      targetStudent = kids[0] ?? null;
    }
  } else if (user.role === "TEACHER") {
    const t = teacherOf(user.id);
    const gIds = t ? teacherGroupIds(t.id) : [];
    if (gIds.length > 0) {
      const ph = gIds.map(() => "?").join(",");
      availableStudents = all<{ id: number; name: string }>(
        `SELECT DISTINCT s.id, u.full_name AS name
         FROM students s JOIN users u ON u.id = s.user_id
         JOIN group_members gm ON gm.student_id = s.id
         WHERE gm.group_id IN (${ph}) ORDER BY u.full_name`,
        ...gIds,
      );
    }
    if (reqStudentId) {
      const found = availableStudents.find((s) => s.id === reqStudentId);
      if (!found) throw forbidden("Ученик не входит в ваши группы");
      targetStudent = found;
    } else {
      targetStudent = availableStudents[0] ?? null;
    }
  } else if (admin && orgId) {
    availableStudents = all<{ id: number; name: string }>(
      `SELECT s.id, u.full_name AS name FROM students s JOIN users u ON u.id = s.user_id
       WHERE s.org_id = ? ORDER BY u.full_name LIMIT 50`,
      orgId,
    );
    targetStudent = reqStudentId
      ? availableStudents.find((s) => s.id === reqStudentId) ?? availableStudents[0] ?? null
      : availableStudents[0] ?? null;
  }

  if (!targetStudent) {
    return {
      student: null,
      availableStudents,
      courses: [],
      intelligence: { masteredCount: 0, weakCount: 0, inProgressCount: 0, recommendations: [], nextSteps: [] },
    };
  }

  const studentGroups = all<{ group_id: number; group_name: string; course_id: number | null; course_title: string | null; course_color: string | null; course_level: string | null }>(
    `SELECT g.id AS group_id, g.name AS group_name, c.id AS course_id, c.title AS course_title, c.color AS course_color, c.level AS course_level
     FROM group_members gm
     JOIN groups g ON g.id = gm.group_id
     LEFT JOIN courses c ON c.id = g.course_id
     WHERE gm.student_id = ? AND g.is_active = 1`,
    targetStudent.id,
  );

  const completedModuleIds = new Set(
    all<{ module_id: number }>("SELECT module_id FROM module_completions WHERE student_id = ?", targetStudent.id).map((r) => r.module_id),
  );

  const courses = studentGroups
    .filter((g) => g.course_id !== null)
    .map((g) => {
      const modules = all<{ id: number; title: string; description: string | null; position: number; xp_reward: number }>(
        "SELECT id, title, description, order_index AS position, xp_reward FROM course_modules WHERE course_id = ? ORDER BY order_index",
        g.course_id!,
      );
      const enrichedModules = modules.map((m) => {
        const lessons = all<{ id: number; title: string; duration_min: number }>(
          "SELECT id, title, duration_min FROM lessons WHERE module_id = ? ORDER BY order_index",
          m.id,
        );
        const done = completedModuleIds.has(m.id);
        return {
          ...m,
          lessons,
          status: done ? ("mastered" as const) : ("planned" as const),
        };
      });

      const firstOpen = enrichedModules.findIndex((m) => m.status !== "mastered");
      if (firstOpen !== -1) enrichedModules[firstOpen].status = "in_progress" as unknown as "mastered";

      const attRow = get<{ total: number; present: number }>(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN a.status IN ('PRESENT','LATE') THEN 1 ELSE 0 END) AS present
         FROM attendance a JOIN sessions s ON s.id = a.session_id
         WHERE a.student_id = ? AND s.group_id = ?`,
        targetStudent!.id,
        g.group_id,
      );
      const attRate = attRow && attRow.total > 0 ? Math.round(((attRow.present || 0) / attRow.total) * 100) : 100;

      const assignRows = all<{ id: number; title: string; due_at: string | null; status: string | null; score: number | null }>(
        `SELECT a.id, a.title, a.due_at, sub.status, sub.score
         FROM assignments a
         LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
         WHERE a.group_id = ? AND a.is_published = 1`,
        targetStudent!.id,
        g.group_id,
      );

      const weakReasons: string[] = [];
      const lowScores = assignRows.filter((a) => a.score !== null && a.score < 65);
      const missing = assignRows.filter((a) => !a.status && a.due_at && new Date(a.due_at).getTime() < Date.now());
      if (attRate < 75) weakReasons.push(`Посещаемость группы ${attRate}% (ниже 75%)`);
      if (lowScores.length > 0) weakReasons.push(`Низкий балл по заданиям: ${lowScores.map((x) => x.title).join(", ")}`);
      if (missing.length > 0) weakReasons.push(`Просроченные задания: ${missing.map((x) => x.title).join(", ")}`);

      const doneCount = enrichedModules.filter((m) => completedModuleIds.has(m.id)).length;
      const progress = enrichedModules.length > 0 ? Math.round((doneCount / enrichedModules.length) * 100) : 0;

      return {
        courseId: g.course_id!,
        groupId: g.group_id,
        groupName: g.group_name,
        title: g.course_title || g.group_name,
        level: g.course_level || "Beginner",
        color: g.course_color || "#8875FF",
        attendanceRate: attRate,
        progress,
        weakReasons,
        modules: enrichedModules,
        assignments: assignRows,
      };
    });

  let masteredCount = 0;
  let inProgressCount = 0;
  let weakCount = 0;
  const recommendations: { title: string; reason: string; href: string; priority: "high" | "medium" | "low" }[] = [];
  const nextSteps: { step: number; title: string; course: string; xpReward: number; href: string }[] = [];

  for (const c of courses) {
    for (const m of c.modules) {
      if (completedModuleIds.has(m.id)) masteredCount++;
      else if ((m.status as string) === "in_progress") {
        inProgressCount++;
        nextSteps.push({
          step: nextSteps.length + 1,
          title: m.title,
          course: c.title,
          xpReward: m.xp_reward,
          href: `/courses/${c.courseId}`,
        });
      }
    }
    if (c.weakReasons.length > 0) {
      weakCount++;
      recommendations.push({
        title: `Усилить направление «${c.title}»`,
        reason: c.weakReasons.join(" · "),
        href: `/courses/${c.courseId}`,
        priority: "high",
      });
    }
    const pendingAssign = c.assignments.find((a) => !a.status);
    if (pendingAssign) {
      recommendations.push({
        title: `Выполнить задание «${pendingAssign.title}»`,
        reason: `Группа ${c.groupName} — закрепит текущий модуль и принесёт XP`,
        href: `/assignments?open=${pendingAssign.id}`,
        priority: "medium",
      });
    }
  }

  return {
    student: targetStudent,
    availableStudents,
    courses,
    intelligence: {
      masteredCount,
      inProgressCount,
      weakCount,
      recommendations: recommendations.slice(0, 6),
      nextSteps: nextSteps.slice(0, 5),
    },
  };
});
