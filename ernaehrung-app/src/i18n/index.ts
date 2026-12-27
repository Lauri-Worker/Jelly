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
