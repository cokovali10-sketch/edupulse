/**
 * Curated open-source media registry (Pexels CDN, free Pexels License).
 * Every URL and license attribution is documented in /IMAGE_SOURCES.md.
 */

export interface MediaAsset {
  id: string;
  url: string;
  alt: string;
  category: "classroom" | "coding" | "robotics" | "design" | "teamwork" | "mentorship" | "achievement";
  sourcePage: string;
}

const px = (id: number, w = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export const MEDIA = {
  landingHero: {
    id: "pexels-3183150",
    url: px(3183150, 1400),
    alt: "Команда учеников и менторов работает над IT-проектом за ноутбуками",
    category: "teamwork",
    sourcePage: "https://www.pexels.com/photo/3183150/",
  },
  landingCampus: {
    id: "pexels-7988744",
    url: px(7988744, 1200),
    alt: "Ученики за компьютерами в современной цифровой аудитории",
    category: "classroom",
    sourcePage: "https://www.pexels.com/photo/7988744/",
  },
  loginShowcase: {
    id: "pexels-3861969",
    url: px(3861969, 1400),
    alt: "Разработчик пишет код на двух мониторах в современной студии",
    category: "coding",
    sourcePage: "https://www.pexels.com/photo/3861969/",
  },
  teacherMentoring: {
    id: "pexels-5621952",
    url: px(5621952, 1200),
    alt: "Преподаватель помогает ученикам осваивать технологии в классе",
    category: "mentorship",
    sourcePage: "https://www.pexels.com/photo/5621952/",
  },
  teacherLab: {
    id: "pexels-32394664",
    url: px(32394664, 1200),
    alt: "Наставник разбирает практическую задачу со студентом за компьютером",
    category: "mentorship",
    sourcePage: "https://www.pexels.com/photo/32394664/",
  },
  coursePython: {
    id: "pexels-1181675",
    url: px(1181675, 1200),
    alt: "Программирование на ноутбуке и работа с алгоритмами",
    category: "coding",
    sourcePage: "https://www.pexels.com/photo/1181675/",
  },
  courseFrontend: {
    id: "pexels-546819",
    url: px(546819, 1200),
    alt: "Крупный план программного кода на тёмном экране",
    category: "coding",
    sourcePage: "https://www.pexels.com/photo/546819/",
  },
  courseRobotics: {
    id: "pexels-7869084",
    url: px(7869084, 1200),
    alt: "Учащиеся собирают и программируют робота в STEM-лаборатории",
    category: "robotics",
    sourcePage: "https://www.pexels.com/photo/7869084/",
  },
  courseDesign: {
    id: "pexels-1181244",
    url: px(1181244, 1200),
    alt: "Дизайнерское рабочее место с ноутбуком для проектирования интерфейсов",
    category: "design",
    sourcePage: "https://www.pexels.com/photo/1181244/",
  },
  courseAi: {
    id: "pexels-1181467",
    url: px(1181467, 1200),
    alt: "Разработка программных продуктов и искусственного интеллекта",
    category: "coding",
    sourcePage: "https://www.pexels.com/photo/1181467/",
  },
  roboticsWorkshop: {
    id: "pexels-7868890",
    url: px(7868890, 1200),
    alt: "Практическое занятие по робототехнике и электронике с преподавателем",
    category: "robotics",
    sourcePage: "https://www.pexels.com/photo/7868890/",
  },
  achievementInnovation: {
    id: "pexels-8294689",
    url: px(8294689, 1200),
    alt: "Ученики тестируют интерактивного робота и празднуют результат",
    category: "achievement",
    sourcePage: "https://www.pexels.com/photo/8294689/",
  },
  portfolioStudio: {
    id: "pexels-3184291",
    url: px(3184291, 1200),
    alt: "Командная презентация и защита учебных проектов",
    category: "teamwork",
    sourcePage: "https://www.pexels.com/photo/3184291/",
  },
} satisfies Record<string, MediaAsset>;

export const COURSE_COVERS: MediaAsset[] = [
  MEDIA.coursePython,
  MEDIA.courseFrontend,
  MEDIA.courseRobotics,
  MEDIA.courseDesign,
  MEDIA.courseAi,
  MEDIA.roboticsWorkshop,
];

export function resolveCourseCover(title?: string | null, explicit?: string | null, index = 0): MediaAsset {
  if (explicit && explicit.trim()) {
    return {
      id: "custom-course-cover",
      url: explicit.trim(),
      alt: title ? `Обложка курса ${title}` : "Обложка курса",
      category: "coding",
      sourcePage: explicit.trim(),
    };
  }
  const t = (title || "").toLowerCase();
  if (t.includes("робот") || t.includes("arduino") || t.includes("iot") || t.includes("steam")) return MEDIA.courseRobotics;
  if (t.includes("дизайн") || t.includes("figma") || t.includes("ui") || t.includes("ux")) return MEDIA.courseDesign;
  if (t.includes("react") || t.includes("web") || t.includes("frontend") || t.includes("js") || t.includes("ts")) return MEDIA.courseFrontend;
  if (t.includes("ai") || t.includes("ии") || t.includes("нейро") || t.includes("data")) return MEDIA.courseAi;
  if (t.includes("python") || t.includes("backend") || t.includes("алгоритм")) return MEDIA.coursePython;
  return COURSE_COVERS[Math.abs(index) % COURSE_COVERS.length];
}

export function resolveProjectCover(category?: string | null, explicit?: string | null, index = 0): MediaAsset {
  if (explicit && explicit.trim()) {
    return {
      id: "custom-project-cover",
      url: explicit.trim(),
      alt: category ? `Проект категории ${category}` : "Учебный проект",
      category: "design",
      sourcePage: explicit.trim(),
    };
  }
  const c = (category || "").toLowerCase();
  if (c.includes("робот") || c.includes("hardware")) return MEDIA.roboticsWorkshop;
  if (c.includes("ui") || c.includes("ux") || c.includes("дизайн")) return MEDIA.courseDesign;
  if (c.includes("web") || c.includes("frontend") || c.includes("сайт")) return MEDIA.courseFrontend;
  if (c.includes("ai") || c.includes("ml") || c.includes("bot")) return MEDIA.courseAi;
  return [MEDIA.coursePython, MEDIA.portfolioStudio, MEDIA.courseFrontend, MEDIA.roboticsWorkshop][Math.abs(index) % 4];
}

export function resolveTeacherCover(index = 0): MediaAsset {
  return [MEDIA.teacherMentoring, MEDIA.teacherLab, MEDIA.landingHero][Math.abs(index) % 3];
}
