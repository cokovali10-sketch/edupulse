/** Timezone helpers for wall-clock <-> UTC conversions in the browser. */

function partsInTz(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return map;
}

/** Converts a wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in `tz` to a UTC ISO string. */
export function zonedToUtcIso(date: string, time: string, tz: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  try {
    const p = partsInTz(guess, tz);
    const asLocal = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
    const offset = asLocal - guess.getTime();
    return new Date(guess.getTime() - offset).toISOString();
  } catch {
    return guess.toISOString();
  }
}

/** "YYYY-MM-DD" of the instant in the given timezone. */
export function ymdInTz(iso: string | Date, tz: string): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  try {
    const p = partsInTz(d, tz);
    return `${p.year}-${p.month}-${p.day}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** "HH:mm" of the instant in the given timezone. */
export function hmInTz(iso: string | Date, tz: string): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  try {
    const p = partsInTz(d, tz);
    return `${p.hour}:${p.minute}`;
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

/** Adds days to a "YYYY-MM-DD" string (pure calendar math). */
export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** Day of week for "YYYY-MM-DD": 0 = Monday … 6 = Sunday. */
export function mondayIndex(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** UTC ISO of local midnight for a "YYYY-MM-DD" in `tz`. */
export function startOfDayIso(ymd: string, tz: string): string {
  return zonedToUtcIso(ymd, "00:00", tz);
}

export const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export const WEEKDAYS_FULL = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
export const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
export const MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

export function fmtYmdHuman(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${d} ${MONTHS_GEN[m - 1]}`;
}
