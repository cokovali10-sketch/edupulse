/** Timezone helpers (no external deps). All stored timestamps are UTC ISO strings. */

function parts(tz: string, date: Date) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const map: Record<string, number> = {};
  for (const p of dtf.formatToParts(date)) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  return map;
}

/** Offset of the timezone from UTC in ms at the given instant. */
export function tzOffsetMs(tz: string, date: Date): number {
  try {
    const p = parts(tz, date);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second);
    return asUtc - Math.floor(date.getTime() / 1000) * 1000;
  } catch {
    return 0;
  }
}

/** UTC instant of local midnight for the given date in tz. */
export function startOfDayInTz(tz: string, date: Date = new Date()): Date {
  const off = tzOffsetMs(tz, date);
  const local = new Date(date.getTime() + off);
  local.setUTCHours(0, 0, 0, 0);
  // Re-evaluate offset at the resulting instant (handles DST transitions).
  const off2 = tzOffsetMs(tz, new Date(local.getTime() - off));
  return new Date(local.getTime() - off2);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86400_000);
}

export function ymdInTz(tz: string, date: Date): string {
  try {
    const p = parts(tz, date);
    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
