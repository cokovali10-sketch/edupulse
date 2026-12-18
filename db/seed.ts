/**
 * Seeds a clearly-labelled DEMO educational centre with realistic data.
 * All names, emails and projects are fictional. Usage: npm run db:seed
 */
import bcrypt from "bcryptjs";
import { get, run, insert, migrate, closeDb, dbFile } from "../src/lib/db";
import { seedRbac } from "../src/lib/rbac";
import { ensureLevels } from "../src/lib/settings";
import { awardXp, evaluateAchievements } from "../src/lib/gamification";
import { syncAttendanceXp } from "../src/lib/attendance";
import { audit } from "../src/lib/audit";

const DEMO_PASSWORD = "Demo1234!";
const DAY = 86400_000;
const MSK_OFFSET_H = 3; // Europe/Moscow, no DST

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function main() {
  migrate();
  const existing = get<{ c: number }>("SELECT COUNT(*) AS c FROM organizations WHERE is_demo = 1");
  if ((existing?.c ?? 0) > 0) {
    console.log("[seed] demo organisation already exists — skipping. Use `npm run db:reset && npm run db:seed` to recreate.");
    return;
  }
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const now = new Date();

  // ── Organisation & branches ────────────────────────────────────────────────
  const orgId = insert(
    "INSERT INTO organizations (name, slug, timezone, is_demo, settings) VALUES (?, ?, ?, 1, ?)",
    "EduPulse Demo Academy",
    "edupulse-demo",
    "Europe/Moscow",
    JSON.stringify({ center: { about: "Демонстрационный образовательный центр (учебные данные, вымышленные персонажи)." } }),
  );
  seedRbac();
  ensureLevels(orgId);

  const branchMain = insert("INSERT INTO branches (org_id, name, address, timezone) VALUES (?, ?, ?, ?)", orgId, "Главный кампус", "г. Москва, ул. Учебная, 1 (демо)", "Europe/Moscow");
  const branchNorth = insert("INSERT INTO branches (org_id, name, address, timezone) VALUES (?, ?, ?, ?)", orgId, "Кампус Север", "г. Москва, пр-т Знаний, 25 (демо)", "Europe/Moscow");

  // ── Users ──────────────────────────────────────────────────────────────────
  function addUser(name: string, email: string, role: string, branchId: number | null, color: string, phone: string | null = null): number {
    return insert(
      "INSERT INTO users (org_id, branch_id, email, password_hash, full_name, role, phone, avatar_color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      orgId,
      branchId,
      email,
      hash,
      name,
      role,
      phone,
      color,
    );
  }

  const superId = addUser("Платформа SuperAdmin", "super@edupulse.demo", "SUPER_ADMIN", null, "#7867FF");
  run("UPDATE users SET branch_id = NULL WHERE id = ?", superId);
  const adminId = addUser("Елена Дорохова", "admin@edupulse.demo", "ADMIN", branchMain, "#36C8E8", "+70000000001");

  const teacherDefs = [
    { name: "Алексей Соколов", email: "teacher@edupulse.demo", spec: "Python, алгоритмы, робототехника", branch: branchMain, color: "#A78BFA" },
    { name: "Мария Лебедева", email: "teacher2@edupulse.demo", spec: "Веб-разработка, UI/UX дизайн", branch: branchNorth, color: "#F5B942" },
  ];
  const teacherIds: number[] = [];
  const teacherUserIds: number[] = [];
  for (const t of teacherDefs) {
    const uid = addUser(t.name, t.email, "TEACHER", t.branch, t.color, `+7000000001${teacherIds.length + 1}`);
    teacherUserIds.push(uid);
    teacherIds.push(insert("INSERT INTO teachers (user_id, org_id, specialization, bio) VALUES (?, ?, ?, ?)", uid, orgId, t.spec, `Преподаватель: ${t.spec}.`));
  }

  const studentDefs = [
    { name: "Иван Петров", email: "student@edupulse.demo", grade: "8 класс", year: 2012, slug: "ivan-petrov", color: "#7867FF" },
    { name: "Анна Смирнова", email: "student2@edupulse.demo", grade: "9 класс", year: 2011, slug: "anna-smirnova", color: "#36C8E8" },
    { name: "Максим Новиков", email: "student3@edupulse.demo", grade: "7 класс", year: 2013, slug: "maksim-novikov", color: "#35C98A" },
    { name: "София Волкова", email: "student4@edupulse.demo", grade: "10 класс", year: 2010, slug: "sofia-volkova", color: "#F5B942" },
    { name: "Тимур Хайруллин", email: "student5@edupulse.demo", grade: "9 класс", year: 2011, slug: "timur-khairullin", color: "#F87171" },
    { name: "Елизавета Кузнецова", email: "student6@edupulse.demo", grade: "6 класс", year: 2014, slug: "elizaveta-kuznetsova", color: "#A78BFA" },
    { name: "Артём Новиков", email: "student7@edupulse.demo", grade: "5 класс", year: 2015, slug: "artyom-novikov", color: "#22D3EE" },
    { name: "Дарья Морозова", email: "student8@edupulse.demo", grade: "11 класс", year: 2009, slug: "darya-morozova", color: "#FB923C" },
  ];
  const studentUserIds: number[] = [];
  const studentIds: number[] = [];
  const portfolioIds: number[] = [];
  for (const s of studentDefs) {
    const uid = addUser(s.name, s.email, "STUDENT", branchMain, s.color);
    studentUserIds.push(uid);
    const sid = insert("INSERT INTO students (user_id, org_id, birth_date, grade) VALUES (?, ?, ?, ?)", uid, orgId, `${s.year}-05-15`, s.grade);
    studentIds.push(sid);
    portfolioIds.push(
      insert(
        "INSERT INTO portfolios (student_id, slug, headline, bio, is_public) VALUES (?, ?, ?, ?, ?)",
        sid,
        s.slug,
        s.slug === "ivan-petrov" ? "Учусь программировать и собирать проекты" : null,
        s.slug === "ivan-petrov" ? "Иван изучает Python и веб-разработку, любит делать игры и полезные боты." : null,
        s.slug === "ivan-petrov" ? 1 : 0,
      ),
    );
  }

  const parentDefs = [
    { name: "Ольга Петрова", email: "parent@edupulse.demo", kids: [0], color: "#F472B6" },
    { name: "Сергей Смирнов", email: "parent2@edupulse.demo", kids: [1], color: "#60A5FA" },
    { name: "Марина Новикова", email: "parent3@edupulse.demo", kids: [2, 6], color: "#34D399" },
  ];
  parentDefs.forEach((p, pi) => {
    const uid = addUser(p.name, p.email, "PARENT", branchMain, p.color, `+7000000002${pi + 1}`);
    const pid = insert("INSERT INTO parents (user_id, org_id) VALUES (?, ?)", uid, orgId);
    for (const k of p.kids) {
      run("INSERT INTO parent_student_relations (parent_id, student_id, relation) VALUES (?, ?, 'parent')", pid, studentIds[k]);
    }
  });

  // ── Achievements catalogue ─────────────────────────────────────────────────
  const achievementDefs = [
    { code: "FIRST_STEP", name: "First Step", desc: "Посетить первое занятие", icon: "footprints", rarity: "common", type: "ATTENDANCE_COUNT", value: 1, xp: 10 },
    { code: "CONSISTENCY", name: "Consistency", desc: "Посетить 5 занятий подряд без пропусков", icon: "flame", rarity: "rare", type: "ATTENDANCE_STREAK", value: 5, xp: 30 },
    { code: "FAST_LEARNER", name: "Fast Learner", desc: "Завершить 2 модуля за 14 дней", icon: "zap", rarity: "rare", type: "FAST_MODULES", value: 2, xp: 40 },
    { code: "PROJECT_CREATOR", name: "Project Creator", desc: "Добавить первый проект в портфолио", icon: "rocket", rarity: "common", type: "PROJECT_COUNT", value: 1, xp: 25 },
    { code: "PERFECT_MONTH", name: "Perfect Month", desc: "Месяц без пропусков: минимум 4 посещённых занятия и ни одного прогула", icon: "calendar-check", rarity: "epic", type: "PERFECT_MONTH", value: 1, xp: 80 },
    { code: "KNOWLEDGE_EXPLORER", name: "Knowledge Explorer", desc: "Изучать два разных направления (курса)", icon: "compass", rarity: "rare", type: "COURSE_COUNT", value: 2, xp: 35 },
    { code: "HOMEWORK_HERO", name: "Homework Hero", desc: "Получить 3 проверенных задания", icon: "book-open-check", rarity: "common", type: "ASSIGNMENT_REVIEWED", value: 3, xp: 30 },
    { code: "RISING_STAR", name: "Rising Star", desc: "Накопить 500 XP", icon: "star", rarity: "epic", type: "XP_TOTAL", value: 500, xp: 50 },
    { code: "LEVEL_5", name: "Master in the Making", desc: "Достичь 5 уровня", icon: "crown", rarity: "legendary", type: "LEVEL_REACHED", value: 5, xp: 60 },
  ];
  for (const a of achievementDefs) {
    run(
      "INSERT INTO achievements (org_id, code, name, description, icon, rarity, condition_type, condition_value, xp_reward) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      orgId,
      a.code,
      a.name,
      a.desc,
      a.icon,
      a.rarity,
      a.type,
      a.value,
      a.xp,
    );
  }

  // ── Courses, modules, lessons ──────────────────────────────────────────────
  const courseDefs: { title: string; desc: string; level: string; color: string; modules: { title: string; lessons: string[] }[] }[] = [
    {
      title: "Python для начинающих",
      desc: "От первых программ до собственных мини-проектов: синтаксис, функции, коллекции, файлы и ООП.",
      level: "Beginner",
      color: "#7867FF",
      modules: [
        { title: "Основы синтаксиса", lessons: ["Переменные и типы данных", "Условия и циклы", "Функции и модули"] },
        { title: "Коллекции и файлы", lessons: ["Списки, кортежи, словари", "Работа с файлами и JSON", "Обработка ошибок"] },
        { title: "ООП и первый проект", lessons: ["Классы и объекты", "Наследование и композиция", "Мини-проект: трекер задач"] },
      ],
    },
    {
      title: "Веб-разработка: HTML, CSS, JavaScript",
      desc: "Создание современных адаптивных сайтов и интерактивных веб-приложений с нуля.",
      level: "Intermediate",
      color: "#36C8E8",
      modules: [
        { title: "Вёрстка и стили", lessons: ["Семантический HTML", "Flexbox и Grid", "Адаптивность и медиазапросы"] },
        { title: "JavaScript в браузере", lessons: ["Переменные и DOM", "События и формы", "Fetch и работа с API"] },
        { title: "Финальный проект", lessons: ["Планирование приложения", "Хранение данных в localStorage", "Публикация проекта"] },
      ],
    },
    {
      title: "Графический дизайн и UI/UX",
      desc: "Композиция, типографика, цвет, прототипирование интерфейсов и защита дизайн-решений.",
      level: "Beginner",
      color: "#F5B942",
      modules: [
        { title: "Основы визуального дизайна", lessons: ["Композиция и сетка", "Типографика", "Цвет и контраст"] },
        { title: "UX и прототипы", lessons: ["Исследование пользователей", "Сценарии и wireframes", "Интерактивный прототип"] },
      ],
    },
    {
      title: "Робототехника и Arduino",
      desc: "Электроника, датчики, моторы и программирование микроконтроллеров на C++.",
      level: "Intermediate",
      color: "#35C98A",
      modules: [
        { title: "Электроника для начинающих", lessons: ["Плата Arduino и пины", "Светодиоды и кнопки", "Аналоговые датчики"] },
        { title: "Управление и механика", lessons: ["Сервоприводы и моторы", "Датчики расстояния", "Проект: умный светофор"] },
      ],
    },
  ];
  const courseIds: number[] = [];
  const moduleIds: number[][] = [];
  const moduleTitles = new Map<number, string>();
  for (const c of courseDefs) {
    const cid = insert("INSERT INTO courses (org_id, title, description, level, color) VALUES (?, ?, ?, ?, ?)", orgId, c.title, c.desc, c.level, c.color);
    courseIds.push(cid);
    const mids: number[] = [];
    c.modules.forEach((m, mi) => {
      const mid = insert("INSERT INTO course_modules (course_id, title, description, order_index, xp_reward) VALUES (?, ?, ?, ?, ?)", cid, m.title, `Модуль ${mi + 1}: ${m.title}`, mi, 50 + mi * 10);
      mids.push(mid);
      moduleTitles.set(mid, m.title);
      m.lessons.forEach((l, li) => {
        insert("INSERT INTO lessons (module_id, title, content, order_index, duration_min) VALUES (?, ?, ?, ?, ?)", mid, l, `Тема «${l}»: теория, разбор примеров и практическое задание.`, li, 45);
      });
    });
    moduleIds.push(mids);
  }

  // ── Groups ─────────────────────────────────────────────────────────────────
  const groupDefs = [
    { name: "Python-101", course: 0, teacher: 0, branch: branchMain, days: [1, 3], hour: 16, dur: 90, room: "A-201", capacity: 10, students: [0, 1, 2, 3, 4] },
    { name: "Web-201", course: 1, teacher: 1, branch: branchMain, days: [0, 2], hour: 17, dur: 90, room: "B-105", capacity: 10, students: [2, 3, 5, 6, 7] },
    { name: "Design-301", course: 2, teacher: 1, branch: branchNorth, days: [5], hour: 11, dur: 120, room: "Art-1", capacity: 8, students: [1, 4, 5, 7] },
    { name: "Robotics-102", course: 3, teacher: 0, branch: branchNorth, days: [1, 3], hour: 17, dur: 90, room: "Lab-3", capacity: 8, students: [0, 4, 6, 7] },
  ];
  const groupIds: number[] = [];
  for (const g of groupDefs) {
    const gid = insert("INSERT INTO groups (org_id, branch_id, course_id, teacher_id, name, capacity) VALUES (?, ?, ?, ?, ?, ?)", orgId, g.branch, courseIds[g.course], teacherIds[g.teacher], g.name, g.capacity);
    groupIds.push(gid);
    for (const s of g.students) run("INSERT INTO group_members (group_id, student_id) VALUES (?, ?)", gid, studentIds[s]);
  }

  // ── Schedule: 8 weeks back, current week, 3 weeks ahead ───────────────────
  const monday = new Date(now);
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

  interface Occurrence {
    scheduleId: number;
    gi: number;
    starts: Date;
    ends: Date;
    title: string;
  }
  const occurrences: Occurrence[] = [];
  const addOccurrence = (gi: number, starts: Date, ends: Date) => {
    const g = groupDefs[gi];
    const title = courseDefs[g.course].title;
    const scheduleId = insert(
      "INSERT INTO schedules (org_id, group_id, teacher_id, branch_id, title, room, starts_at, ends_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED', ?)",
      orgId,
      groupIds[gi],
      teacherIds[g.teacher],
      g.branch,
      title,
      g.room,
      starts.toISOString(),
      ends.toISOString(),
      adminId,
    );
    occurrences.push({ scheduleId, gi, starts, ends, title });
  };
  for (let gi = 0; gi < groupDefs.length; gi++) {
    const g = groupDefs[gi];
    for (let w = -8; w <= 3; w++) {
      for (const d of g.days) {
        const starts = new Date(monday.getTime() + (w * 7 + d) * DAY + (g.hour - MSK_OFFSET_H) * 3600_000);
        // Skip the auto slot in the past if a manual "today" session will be added instead.
        if (starts.getTime() >= now.getTime()) {
          addOccurrence(gi, starts, new Date(starts.getTime() + g.dur * 60_000));
        } else if (now.getTime() - starts.getTime() > 6 * 3600_000 || gi > 1) {
          addOccurrence(gi, starts, new Date(starts.getTime() + g.dur * 60_000));
        }
      }
    }
  }
  // Two guaranteed "today" sessions so the admin dashboard shows today's attendance.
  const todayBase = new Date(now);
  todayBase.setUTCMinutes(0, 0, 0);
  for (const gi of [0, 1]) {
    const g = groupDefs[gi];
    const starts = new Date(todayBase.getTime() - (gi === 0 ? 2.5 : 4) * 3600_000);
    addOccurrence(gi, starts, new Date(starts.getTime() + g.dur * 60_000));
  }

  occurrences.sort((a, b) => a.starts.getTime() - b.starts.getTime());
  const rand = rng(20261218);
  let attendanceCount = 0;
  let sessionCount = 0;

  for (const occ of occurrences) {
    if (occ.starts.getTime() >= now.getTime()) continue;
    const g = groupDefs[occ.gi];
    const lessonTitles = courseDefs[g.course].modules.flatMap((m) => m.lessons);
    const topic = lessonTitles[Math.floor(rand() * lessonTitles.length)];
    const sessionId = insert(
      "INSERT INTO sessions (org_id, schedule_id, group_id, teacher_id, starts_at, ends_at, topic, status, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)",
      orgId,
      occ.scheduleId,
      groupIds[occ.gi],
      teacherIds[g.teacher],
      occ.starts.toISOString(),
      occ.ends.toISOString(),
      topic,
      occ.ends.toISOString(),
    );
    sessionCount++;
    for (const sj of g.students) {
      const r = rand();
      const status = r < 0.74 ? "PRESENT" : r < 0.86 ? "LATE" : r < 0.93 ? "EXCUSED" : "ABSENT";
      const attId = insert(
        "INSERT INTO attendance (session_id, student_id, status, marked_by, marked_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        sessionId,
        studentIds[sj],
        status,
        teacherUserIds[g.teacher],
        occ.ends.toISOString(),
        occ.ends.toISOString(),
      );
      attendanceCount++;
      syncAttendanceXp({
        orgId,
        studentUserId: studentUserIds[sj],
        attendanceId: attId,
        status,
        actorId: teacherUserIds[g.teacher],
        actorName: teacherDefs[g.teacher].name,
      });
    }
  }

  // ── Assignments & submissions ──────────────────────────────────────────────
  const assignmentDefs = [
    { gi: 0, title: "Калькулятор на Python", desc: "Напишите консольный калькулятор с функциями для четырёх арифметических операций и обработкой деления на ноль.", offsetDays: -4, xp: 20 },
    { gi: 0, title: "Словарь студентов", desc: "Создайте словарь с информацией о пяти учениках и выведите средний возраст.", offsetDays: 6, xp: 25 },
    { gi: 1, title: "Адаптивная карточка товара", desc: "Сверстайте карточку товара с помощью Flexbox. Проверьте отображение на ширине 375px и 1440px.", offsetDays: -3, xp: 20 },
    { gi: 1, title: "To-Do список на JavaScript", desc: "Реализуйте добавление, удаление и отметку выполнения задач с сохранением в localStorage.", offsetDays: 5, xp: 30 },
    { gi: 2, title: "Мудборд и палитра проекта", desc: "Соберите мудборд из 12 референсов и палитру из 5 цветов с обоснованием выбора.", offsetDays: -2, xp: 20 },
    { gi: 2, title: "Прототип мобильного приложения", desc: "Спроектируйте 5 экранов приложения для заметок и свяжите их интерактивными переходами.", offsetDays: 7, xp: 30 },
    { gi: 3, title: "Мигающий светодиод", desc: "Соберите схему со светодиодом и резистором, напишите скетч для трёх режимов мигания.", offsetDays: -5, xp: 20 },
    { gi: 3, title: "Ультразвуковой дальномер", desc: "Подключите датчик HC-SR04 и выводите расстояние в Serial Monitor.", offsetDays: 4, xp: 25 },
  ];
  let submissionCount = 0;
  for (const a of assignmentDefs) {
    const g = groupDefs[a.gi];
    const due = new Date(now.getTime() + a.offsetDays * DAY);
    due.setUTCHours(18, 0, 0, 0);
    const aid = insert(
      "INSERT INTO assignments (org_id, group_id, course_id, title, description, due_at, xp_reward, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      orgId,
      groupIds[a.gi],
      courseIds[g.course],
      a.title,
      a.desc,
      due.toISOString(),
      a.xp,
      teacherUserIds[g.teacher],
    );
    for (const sj of g.students) {
      const r = rand();
      if (a.offsetDays < 0 && r < 0.78) {
        const submittedAt = new Date(due.getTime() - (1 + rand() * 3) * DAY).toISOString();
        const score = 60 + Math.floor(rand() * 40);
        const subId = insert(
          "INSERT INTO assignment_submissions (assignment_id, student_id, content, link_url, status, score, feedback, submitted_at, reviewed_by, reviewed_at) VALUES (?, ?, ?, ?, 'REVIEWED', ?, ?, ?, ?, ?)",
          aid,
          studentIds[sj],
          "Работа выполнена, код и скриншоты приложены в репозитории.",
          `https://github.com/edupulse-demo/task-${aid}-${sj}`,
          score,
          score >= 85 ? "Отличная работа! Чистый код и понятные комментарии." : "Хорошая работа. Обратите внимание на обработку краевых случаев.",
          submittedAt,
          teacherUserIds[g.teacher],
          new Date(due.getTime() + 0.5 * DAY).toISOString(),
        );
        submissionCount++;
        awardXp({
          orgId,
          userId: studentUserIds[sj],
          amount: a.xp,
          reason: `Задание проверено: «${a.title}»`,
          sourceType: "assignment",
          sourceId: String(subId),
          createdBy: teacherUserIds[g.teacher],
        });
      } else if (a.offsetDays > 0 && r < 0.35) {
        insert(
          "INSERT INTO assignment_submissions (assignment_id, student_id, content, link_url, status, submitted_at) VALUES (?, ?, ?, ?, 'SUBMITTED', ?)",
          aid,
          studentIds[sj],
          "Черновик решения прикреплён, прошу проверить.",
          null,
          new Date(now.getTime() - rand() * 2 * DAY).toISOString(),
        );
        submissionCount++;
      }
    }
  }

  // ── Module completions ─────────────────────────────────────────────────────
  const completionDefs: { sj: number; moduleId: number; daysAgo: number }[] = [
    { sj: 0, moduleId: moduleIds[0][0], daysAgo: 30 },
    { sj: 0, moduleId: moduleIds[0][1], daysAgo: 20 },
    { sj: 0, moduleId: moduleIds[3][0], daysAgo: 16 },
    { sj: 1, moduleId: moduleIds[0][0], daysAgo: 25 },
    { sj: 1, moduleId: moduleIds[2][0], daysAgo: 12 },
    { sj: 2, moduleId: moduleIds[1][0], daysAgo: 18 },
    { sj: 3, moduleId: moduleIds[1][0], daysAgo: 24 },
    { sj: 3, moduleId: moduleIds[1][1], daysAgo: 17 },
    { sj: 5, moduleId: moduleIds[2][0], daysAgo: 10 },
    { sj: 6, moduleId: moduleIds[3][0], daysAgo: 9 },
  ];
  for (const c of completionDefs) {
    const at = new Date(now.getTime() - c.daysAgo * DAY).toISOString();
    run(
      "INSERT INTO module_completions (student_id, module_id, completed_by, completed_at) VALUES (?, ?, ?, ?)",
      studentIds[c.sj],
      c.moduleId,
      teacherUserIds[0],
      at,
    );
    const reward = get<{ xp_reward: number }>("SELECT xp_reward FROM course_modules WHERE id = ?", c.moduleId)?.xp_reward ?? 50;
    awardXp({
      orgId,
      userId: studentUserIds[c.sj],
      amount: reward,
      reason: `Завершен модуль «${moduleTitles.get(c.moduleId)}»`,
      sourceType: "module",
      sourceId: String(c.moduleId),
      createdBy: teacherUserIds[0],
    });
  }

  // ── Portfolios & projects ──────────────────────────────────────────────────
  const projectDefs = [
    { sj: 0, title: "TaskQuest — трекер задач на Python", desc: "Консольное приложение для управления задачами: приоритеты, дедлайны, сохранение в JSON и статистика выполнения.", cat: "Программирование", gh: "https://github.com/edupulse-demo/taskquest", demo: "https://example.com/demo/taskquest", tech: "Python, JSON, Tkinter", course: 0, status: "PUBLISHED", daysAgo: 18 },
    { sj: 0, title: "Portfolio Landing", desc: "Адаптивная страница-портфолио с анимациями появления секций и тёмной темой.", cat: "Веб-разработка", gh: "https://github.com/edupulse-demo/portfolio-landing", demo: "https://example.com/demo/portfolio", tech: "HTML, CSS, JavaScript", course: 1, status: "PUBLISHED", daysAgo: 9 },
    { sj: 1, title: "Coffee Shop UI Kit", desc: "Набор компонентов и экранов для кофейни: меню, карточка товара, корзина, оформление заказа.", cat: "Дизайн", gh: null, demo: "https://example.com/demo/coffee-ui", tech: "Figma, Auto Layout, Components", course: 2, status: "PUBLISHED", daysAgo: 14 },
    { sj: 1, title: "JS Quiz Game", desc: "Викторина с таймером и подсчётом очков (в разработке).", cat: "Веб-разработка", gh: "https://github.com/edupulse-demo/quiz", demo: null, tech: "JavaScript, CSS", course: 1, status: "DRAFT", daysAgo: 4 },
    { sj: 2, title: "Arduino Smart Traffic Light", desc: "Макет умного светофора с датчиком расстояния и кнопкой для пешеходов.", cat: "Робототехника", gh: "https://github.com/edupulse-demo/smart-light", demo: "https://example.com/demo/traffic-light", tech: "Arduino, C++, HC-SR04", course: 3, status: "PUBLISHED", daysAgo: 11 },
    { sj: 3, title: "Weather Dashboard", desc: "Дашборд погоды на чистом JavaScript с графиками температуры за неделю.", cat: "Веб-разработка", gh: "https://github.com/edupulse-demo/weather", demo: "https://example.com/demo/weather", tech: "JavaScript, Canvas, Fetch API", course: 1, status: "PUBLISHED", daysAgo: 7 },
    { sj: 5, title: "Brand Identity: Eco Cafe", desc: "Айдентика экокафе: логотип, палитра, типографика и носители.", cat: "Дизайн", gh: null, demo: "https://example.com/demo/eco-cafe", tech: "Figma, Illustrator", course: 2, status: "PUBLISHED", daysAgo: 6 },
  ];
  for (const p of projectDefs) {
    const at = new Date(now.getTime() - p.daysAgo * DAY).toISOString();
    const pid = insert(
      "INSERT INTO portfolio_projects (portfolio_id, title, description, category, github_url, demo_url, technologies, course_id, status, is_visible, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)",
      portfolioIds[p.sj],
      p.title,
      p.desc,
      p.cat,
      p.gh,
      p.demo,
      p.tech,
      courseIds[p.course],
      p.status,
      at,
      at,
    );
    awardXp({
      orgId,
      userId: studentUserIds[p.sj],
      amount: 30,
      reason: `Проект в портфолио: «${p.title}»`,
      sourceType: "project",
      sourceId: String(pid),
      createdBy: studentUserIds[p.sj],
    });
  }

  // Final achievement sweep
  for (const sid of studentIds) evaluateAchievements(sid, orgId);

  audit({
    orgId,
    actorId: superId,
    actorName: "Платформа SuperAdmin",
    action: "demo.seed",
    entityType: "organization",
    entityId: orgId,
    meta: { note: "Созданы демонстрационные данные. Пароль всех аккаунтов: Demo1234!" },
  });

  const counts = {
    users: get<{ c: number }>("SELECT COUNT(*) AS c FROM users")?.c,
    sessions: sessionCount,
    attendance: attendanceCount,
    submissions: submissionCount,
    xp: get<{ c: number }>("SELECT COUNT(*) AS c FROM xp_transactions")?.c,
    achievementsAwarded: get<{ c: number }>("SELECT COUNT(*) AS c FROM student_achievements")?.c,
    notifications: get<{ c: number }>("SELECT COUNT(*) AS c FROM notifications")?.c,
  };
  console.log(`[seed] done at ${dbFile()}`);
  console.log("[seed] demo accounts (password: Demo1234!):");
  console.log("  super@edupulse.demo | admin@edupulse.demo | teacher@edupulse.demo | teacher2@edupulse.demo");
  console.log("  student@edupulse.demo (student2..8) | parent@edupulse.demo | parent2@edupulse.demo | parent3@edupulse.demo");
  console.log("[seed] stats:", counts);
}

try {
  main();
} catch (e) {
  console.error("[seed] failed:", e);
  process.exitCode = 1;
} finally {
  closeDb();
}
