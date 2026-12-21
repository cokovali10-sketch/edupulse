import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";

const db = new DatabaseSync("D:/edupulse/.data/edupulse.db");
db.exec("PRAGMA foreign_keys = ON");

const GROUPS_DATA = [
  {
    name: "1 группа",
    days: [3, 5], // Среда, Пятница
    start: "09:00",
    end: "10:30",
    students: [
      { name: "Алибек Арлан", birth_year: 2016 },
      { name: "Молдаханов Амир", birth_year: 2013 },
      { name: "Герасимов Арсений" },
      { name: "Ермек Арлан" },
      { name: "Бейсен Руслан" },
      { name: "Клепец Кирилл" },
      { name: "Беломестнов Иван" },
      { name: "Бугаенко Артемий" },
    ],
  },
  {
    name: "2 группа",
    days: [3, 5],
    start: "10:40",
    end: "12:10",
    students: [
      { name: "Есдавлетов Дияр" },
      { name: "Талгат Али" },
      { name: "Темирхан Зере" },
      { name: "Ибраев Амирали" },
      { name: "Машиков Артем" },
      { name: "Оралбек Дінмухаммед" },
      { name: "Нерубенко Даниил" },
    ],
  },
  {
    name: "3 группа",
    days: [2, 4], // Вторник, Четверг
    start: "15:20",
    end: "16:50",
    students: [
      { name: "Берчак Карина" },
      { name: "Казбеков Дэни" },
      { name: "Сковородников Артем" },
      { name: "Магзум Ескендір" },
      { name: "Ахметчин Ильяс" },
      { name: "Чертков Клим Артемович" },
      { name: "Жүніс Эмирлан" },
      { name: "Садвокасова Аделина" },
      { name: "Жуматай Амир" },
    ],
  },
  {
    name: "4 группа",
    days: [2, 4],
    start: "17:00",
    end: "18:30",
    students: [
      { name: "Ландыс Артур" },
      { name: "Уварова Алина" },
      { name: "Бабенко Дмитрий" },
      { name: "Истратов Лев" },
      { name: "Савельев Глеб" },
      { name: "Марат Әділет" },
      { name: "Темирхан Наби" },
      { name: "Ертай Арлан" },
      { name: "Беркайыр Альмансур" },
      { name: "Червинский Эдуард" },
    ],
  },
  {
    name: "7 группа",
    days: [3, 5],
    start: "15:20",
    end: "16:50",
    students: [
      { name: "Нурланов Ильяс" },
      { name: "Макаров Данила" },
      { name: "Галыбаев Бексултан" },
      { name: "Кенжегалиев Маргулан" },
      { name: "Жантемір Абдулазиз" },
      { name: "Қуанышұлы Мағди" },
      { name: "Сериков Адильхан" },
      { name: "Сандыбаев Тамерлан" },
      { name: "Нидзельский Богдан" },
      { name: "Цоков Али" },
    ],
  },
  {
    name: "8 группа",
    days: [3, 5],
    start: "17:00",
    end: "18:30",
    students: [
      { name: "Мақсутқызы Әдия" },
      { name: "Чесноков Никита" },
      { name: "Сергеев Игорь Денисович" },
      { name: "Шмидт София Владимировна" },
      { name: "Конжуровский Николай" },
      { name: "Накыжан Ерсайын" },
      { name: "Бейсен Тамирлан" },
      { name: "Серікбай Тайыр" },
      { name: "Абдрашитов Шамиль" },
      { name: "Бугаенко Артемий" },
    ],
  },
];

const org = db.prepare("SELECT id FROM organizations LIMIT 1").get();
const branch = db.prepare("SELECT id FROM branches LIMIT 1").get();
const orgId = org.id;
const branchId = branch?.id ?? null;

// Update demo teacher name to Жусупов Абылайхан Сагитович
const teacherUser = db.prepare("SELECT id FROM users WHERE email = 'teacher@edupulse.demo'").get();
if (teacherUser) {
  db.prepare("UPDATE users SET full_name = ? WHERE id = ?").run("Жусупов Абылайхан Сагитович", teacherUser.id);
}
const teacherRow = db.prepare("SELECT id FROM teachers WHERE user_id = ?").get(teacherUser.id);
const teacherId = teacherRow.id;

// Ensure course Программирование exists
let course = db.prepare("SELECT id FROM courses WHERE title = 'Программирование' AND org_id = ?").get(orgId);
if (!course) {
  const res = db
    .prepare("INSERT INTO courses (org_id, title, description, level, is_published) VALUES (?, ?, ?, ?, 1)")
    .run(orgId, "Программирование", "Кружок программирования — Кокшетау", "ALL");
  course = { id: Number(res.lastInsertRowid) };
}

const demoHash = bcrypt.hashSync("Demo1234!", 8);
const studentMap = new Map();
let createdStudents = 0;
let createdGroups = 0;
let createdSchedules = 0;

const insUser = db.prepare(
  "INSERT INTO users (org_id, branch_id, role, full_name, email, password_hash, is_active) VALUES (?, ?, 'STUDENT', ?, ?, ?, 1)"
);
const insStudent = db.prepare(
  "INSERT INTO students (user_id, org_id) VALUES (?, ?)"
);

let idx = 1;
for (const g of GROUPS_DATA) {
  let group = db.prepare("SELECT id FROM groups WHERE name = ? AND org_id = ?").get(g.name, orgId);
  if (!group) {
    const res = db
      .prepare("INSERT INTO groups (org_id, branch_id, course_id, teacher_id, name, capacity, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)")
      .run(orgId, branchId, course.id, teacherId, g.name, 15);
    group = { id: Number(res.lastInsertRowid) };
    createdGroups++;
  } else {
    db.prepare("UPDATE groups SET teacher_id = ?, course_id = ? WHERE id = ?").run(teacherId, course.id, group.id);
  }

  for (const s of g.students) {
    let studentId = studentMap.get(s.name);
    if (!studentId) {
      const existing = db
        .prepare("SELECT st.id FROM students st JOIN users u ON u.id = st.user_id WHERE u.full_name = ? AND st.org_id = ?")
        .get(s.name, orgId);
      if (existing) {
        studentId = existing.id;
      } else {
        const email = `student.dec26.${idx++}@edupulse.kz`;
        const uRes = insUser.run(orgId, branchId, s.name, email, demoHash);
        const sRes = insStudent.run(Number(uRes.lastInsertRowid), orgId);
        studentId = Number(sRes.lastInsertRowid);
        createdStudents++;
      }
      studentMap.set(s.name, studentId);
    }

    db.prepare("INSERT OR IGNORE INTO group_members (group_id, student_id) VALUES (?, ?)").run(group.id, studentId);
  }

  // Create full December 2026 schedules (Dec 1 - Dec 31, 2026)
  for (let day = 1; day <= 31; day++) {
    const d = new Date(Date.UTC(2026, 11, day));
    if (!g.days.includes(d.getUTCDay())) continue;
    const dateStr = `2026-12-${String(day).padStart(2, "0")}`;
    const startsAt = `${dateStr}T${g.start}:00+05:00`;
    const endsAt = `${dateStr}T${g.end}:00+05:00`;
    let sched = db.prepare("SELECT id FROM schedules WHERE group_id = ? AND starts_at = ?").get(group.id, startsAt);
    if (!sched) {
      const sRes = db.prepare(
        "INSERT INTO schedules (org_id, group_id, teacher_id, branch_id, title, room, starts_at, ends_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PLANNED', ?)"
      ).run(orgId, group.id, teacherId, branchId, `Программирование · ${g.name}`, "Кабинет IT-1", startsAt, endsAt, teacherUser.id);
      sched = { id: Number(sRes.lastInsertRowid) };
      createdSchedules++;
    }

    // For past December lessons (Dec 1 - Dec 19), ensure a completed session + attendance exist
    if (day <= 19) {
      let sess = db.prepare("SELECT id FROM sessions WHERE schedule_id = ?").get(sched.id);
      if (!sess) {
        const sessRes = db.prepare(
          "INSERT INTO sessions (org_id, group_id, teacher_id, schedule_id, status, starts_at, ends_at) VALUES (?, ?, ?, ?, 'COMPLETED', ?, ?)"
        ).run(orgId, group.id, teacherId, sched.id, startsAt, endsAt);
        sess = { id: Number(sessRes.lastInsertRowid) };
        const members = db.prepare("SELECT student_id FROM group_members WHERE group_id = ?").all(group.id);
        for (let mIdx = 0; mIdx < members.length; mIdx++) {
          const st = (day + mIdx) % 12 === 0 ? "ABSENT" : (day + mIdx) % 9 === 0 ? "LATE" : "PRESENT";
          db.prepare(
            "INSERT OR IGNORE INTO attendance (session_id, student_id, status, marked_by) VALUES (?, ?, ?, ?)"
          ).run(sess.id, members[mIdx].student_id, st, teacherUser.id);
        }
      }
    }
  }
}

console.log(JSON.stringify({ ok: true, createdGroups, createdStudents, uniqueStudents: studentMap.size, createdSchedules }));
