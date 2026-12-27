/** Kalendertag in der Zeitzone des Geräts, Form „2026-12-27“. Bewusst kein UTC-Zeitstempel. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (date: Date): Day =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Mittags gerechnet, damit die Zeitumstellung keinen Tag verschiebt. */
export function dayToDate(day: Day): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date, 12);
}

export function addDays(day: Day, count: number): Day {
  const date = dayToDate(day);
  date.setDate(date.getDate() + count);
  return toDay(date);
}

export const isDay = (value: unknown): value is Day =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(dayToDate(value)) === value;
