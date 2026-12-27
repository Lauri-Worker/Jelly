import type { Macro } from './energy';
import { isEntrySource, type EntrySource } from './food';
import { parseDecimal } from './profile';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

/** Nährwerte der gegessenen Menge. Gramm fehlen, wenn sie nicht bekannt sind, statt als 0 zu zählen. */
export type Nutrition = { kcal: number } & Partial<Record<Macro, number>>;

export type DiaryEntry = Nutrition & {
  id: string;
  meal: Meal;
  /** Leer bei einem Schnelleintrag nur mit Kalorien. */
  name: string;
  /** Fehlt bei von Hand eingetragenen Werten. */
  source?: EntrySource;
  createdAt: string;
  /** Grundlage für den späteren Abgleich zwischen Geräten. */
  updatedAt: string;
};

export type EntryInput = Nutrition & { meal: Meal; name: string; source?: EntrySource };

/** Eingabegrenzen gegen Tippfehler, keine Bewertung. */
export const ENTRY_LIMITS = { kcal: 5000, grams: 500, name: 80 } as const;

export function parseKcal(text: string): number | undefined {
  const trimmed = text.trim();
  const value = /^\d{1,4}$/.test(trimmed) ? Number(trimmed) : undefined;
  return value !== undefined && value <= ENTRY_LIMITS.kcal ? value : undefined;
}

/** Leeres Feld: `undefined` (unbekannt). Unlesbar oder zu groß: `'invalid'`. */
export function parseGrams(text: string): number | undefined | 'invalid' {
  if (text.trim() === '') return undefined;
  const value = parseDecimal(text);
  return value !== undefined && value <= ENTRY_LIMITS.grams ? value : 'invalid';
}

export type DayTotal = {
  kcal: number;
  grams: Record<Macro, number>;
  /** Anzahl der Einträge, bei denen mindestens ein Nährstoff fehlt. */
  incomplete: number;
};

export function sumEntries(entries: readonly Nutrition[]): DayTotal {
  const total: DayTotal = { kcal: 0, grams: { carbs: 0, protein: 0, fat: 0 }, incomplete: 0 };
  for (const e of entries) {
    total.kcal += e.kcal;
    total.grams.carbs += e.carbs ?? 0;
    total.grams.protein += e.protein ?? 0;
    total.grams.fat += e.fat ?? 0;
    if (e.carbs === undefined || e.protein === undefined || e.fat === undefined) total.incomplete++;
  }
  return total;
}

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isOptionalAmount = (value: unknown) => value === undefined || isAmount(value);

export function isEntry(value: unknown): value is DiaryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' && typeof e.name === 'string' && MEALS.includes(e.meal as Meal) &&
    isAmount(e.kcal) && isOptionalAmount(e.carbs) && isOptionalAmount(e.protein) && isOptionalAmount(e.fat) &&
    (e.source === undefined || isEntrySource(e.source))
  );
}
