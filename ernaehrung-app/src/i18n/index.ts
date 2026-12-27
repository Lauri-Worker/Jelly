import { addDays, dayToDate, type Day } from '@/domain/day';

import { de, type TextKey, type Texts } from './de';

/** Neue Sprache: Datei wie `de.ts` anlegen, hier eintragen und `language` umschalten. */
const languages = { de } satisfies Record<string, Texts>;
const language: keyof typeof languages = 'de';

export type { TextKey };

export function t(key: TextKey, values: Record<string, string | number> = {}): string {
  const text: string = languages[language][key];
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
}

/** 1850 wird zu „1.850“. */
export function formatKcal(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, '.');
}

/** 72.5 wird zu „72,5“. Unabhängig von Intl, damit iOS, Android und Web gleich anzeigen. */
export function formatNumber(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/** „Heute“, „Gestern“ oder „Mo., 21.12.“, bei anderen Jahren mit Jahreszahl. */
export function formatDay(day: Day, today: Day): string {
  if (day === today) return t('day.today');
  if (day === addDays(today, -1)) return t('day.yesterday');
  const date = dayToDate(day);
  const values = { weekday: t(`day.${WEEKDAYS[date.getDay()]}`), date: date.getDate(), month: date.getMonth() + 1 };
  return day.slice(0, 4) === today.slice(0, 4)
    ? t('day.date', values)
    : t('day.dateYear', { ...values, year: date.getFullYear() });
}
