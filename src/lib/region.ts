import type { Locale } from "./i18n";

export const DEFAULT_REGION = {
  country: "Kazakhstan",
  city: "Kokshetau",
  timezone: "Asia/Almaty",
  currency: "KZT",
  locale: "ru" as Locale,
} as const;

export const KZ_CITIES = [
  "Кокшетау",
  "Астана",
  "Алматы",
  "Шымкент",
  "Караганда",
  "Актобе",
  "Тараз",
  "Павлодар",
  "Усть-Каменогорск",
  "Семей",
  "Атырау",
  "Костанай",
  "Кызылорда",
  "Уральск",
  "Петропавловск",
  "Актау",
  "Туркестан",
] as const;

export function formatKzt(amount: number, locale: Locale = "ru"): string {
  const intlLoc = locale === "kz" ? "kk-KZ" : locale === "en" ? "en-US" : "ru-KZ";
  const num = new Intl.NumberFormat(intlLoc, { maximumFractionDigits: 0 }).format(Math.round(amount));
  return `${num} ₸`;
}

export function isValidKzPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"));
}
