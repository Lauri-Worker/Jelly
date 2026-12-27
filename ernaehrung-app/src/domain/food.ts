import type { Nutrition } from './diary';
import type { Macro } from './energy';

export type Unit = 'g' | 'ml';
export type Portion = { label: string; amount: number };

export type Food = {
  /** „own:…“ für eigene, „off:<Barcode>“ für Open Food Facts. */
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  unit: Unit;
  /** Nährwerte je 100 g oder 100 ml. */
  per100: Nutrition;
  portions: Portion[];
};

export const isOwn = (food: Pick<Food, 'id'>) => food.id.startsWith('own:');

/** Eintrag im persönlichen Vorrat: eigene, gemerkte und zuletzt verwendete Lebensmittel. */
export type LibraryItem = { food: Food; favorite?: boolean; lastUsed?: string; lastAmount?: number };
export type Library = Record<string, LibraryItem>;

/** Woraus ein Tagebucheintrag berechnet wurde. So lässt sich die Menge später ohne Rundungsfehler ändern. */
export type EntrySource = { foodId: string; amount: number; unit: Unit; per100: Nutrition };

export const FOOD_LIMITS = { amount: 5000, kcalPer100: 900, name: 80, recent: 50 } as const;

const MACRO_KEYS: Macro[] = ['carbs', 'protein', 'fat'];
const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Mehr als reines Fett (900 kcal) oder mehr als 100 g Nährstoffe je 100 g kann nicht stimmen. */
export function isPlausiblePer100(n: Nutrition): boolean {
  if (!isAmount(n.kcal) || n.kcal > FOOD_LIMITS.kcalPer100) return false;
  let sum = 0;
  for (const m of MACRO_KEYS) {
    const value = n[m];
    if (value === undefined) continue;
    if (!isAmount(value)) return false;
    sum += value;
  }
  // Etwas Spielraum, weil Etiketten runden.
  return sum <= 102;
}

/**
 * Fett (9 kcal/g) und Eiweiß (4 kcal/g) allein dürfen nicht mehr Energie liefern als angegeben.
 * Kohlenhydrate zählen nicht mit, weil Süßstoffe wie Erythrit darunterfallen und kaum Energie haben.
 */
export const isEnergyConsistent = (n: Nutrition) =>
  n.kcal * 1.1 + 10 >= 9 * (n.fat ?? 0) + 4 * (n.protein ?? 0);

/** Suchtreffer, deren Name oder Marke alle Suchwörter enthält, zuerst. Sonst bleibt die Reihenfolge. */
export function rankFoods(foods: Food[], query: string): Food[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (f: Food) => {
    const text = normalize(`${f.name} ${f.brand ?? ''}`);
    return words.every((w) => text.includes(w));
  };
  return [...foods.filter(matches), ...foods.filter((f) => !matches(f))];
}

/** Nährwerte einer Menge. Unbekannte Nährstoffe bleiben unbekannt. */
export function scaleNutrition(per100: Nutrition, amount: number): Nutrition {
  const result: Nutrition = { kcal: Math.round((per100.kcal * amount) / 100) };
  for (const m of MACRO_KEYS) {
    const value = per100[m];
    if (value !== undefined) result[m] = Math.round((value * amount) / 10) / 10;
  }
  return result;
}

export function parseAmount(text: string): number | undefined {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d)?$/.test(clean)) return undefined;
  const value = Number(clean);
  return value > 0 && value <= FOOD_LIMITS.amount ? value : undefined;
}

/** Prüft EAN-8, UPC-A und EAN-13 samt Prüfziffer. Liefert EAN-8 oder EAN-13. */
export function normalizeBarcode(input: string): string | undefined {
  const digits = input.replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(digits)) return undefined;
  const code = digits.length === 12 ? `0${digits}` : digits;
  const sum = [...code]
    .reverse()
    .reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0 ? code : undefined;
}

const normalize = (text: string) =>
  text.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const byRecent = (a: LibraryItem, b: LibraryItem) => (b.lastUsed ?? '').localeCompare(a.lastUsed ?? '');

/** Sucht im eigenen Vorrat. Treffer am Wortanfang zuerst, dann Favoriten, dann zuletzt verwendet. */
export function searchLibrary(library: Library, query: string): LibraryItem[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (item: LibraryItem) =>
    (normalize(item.food.name).startsWith(words[0]) ? 2 : 0) + (item.favorite ? 1 : 0);
  return Object.values(library)
    .filter(({ food }) => {
      const text = normalize(`${food.name} ${food.brand ?? ''}`);
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => score(b) - score(a) || byRecent(a, b));
}

export const favorites = (library: Library) =>
  Object.values(library).filter((i) => i.favorite).sort((a, b) => a.food.name.localeCompare(b.food.name));

export const recents = (library: Library, limit = 15) =>
  Object.values(library).filter((i) => i.lastUsed && !i.favorite).sort(byRecent).slice(0, limit);

export const ownFoods = (library: Library) =>
  Object.values(library).filter((i) => isOwn(i.food) && !i.favorite && !i.lastUsed)
    .sort((a, b) => a.food.name.localeCompare(b.food.name));

/** Begrenzt den Vorrat. Eigene Lebensmittel und Favoriten bleiben immer. */
export function pruneLibrary(library: Library): Library {
  const kept = new Set(
    Object.values(library).filter((i) => i.lastUsed).sort(byRecent).slice(0, FOOD_LIMITS.recent).map((i) => i.food.id));
  return Object.fromEntries(
    Object.entries(library).filter(([id, i]) => i.favorite || isOwn(i.food) || kept.has(id)));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isPer100 = (v: unknown): v is Nutrition => isRecord(v) && isPlausiblePer100(v as Nutrition);
const isUnit = (v: unknown): v is Unit => v === 'g' || v === 'ml';

export function isLibrary(value: unknown): value is Library {
  return isRecord(value) && Object.entries(value).every(([id, item]) => {
    if (!isRecord(item) || !isRecord(item.food)) return false;
    const f = item.food;
    return f.id === id && typeof f.name === 'string' && isUnit(f.unit) && isPer100(f.per100) &&
      Array.isArray(f.portions) &&
      f.portions.every((p) => isRecord(p) && typeof p.label === 'string' && isAmount(p.amount));
  });
}

export const isEntrySource = (v: unknown): v is EntrySource =>
  isRecord(v) && typeof v.foodId === 'string' && isAmount(v.amount) && isUnit(v.unit) && isPer100(v.per100);
