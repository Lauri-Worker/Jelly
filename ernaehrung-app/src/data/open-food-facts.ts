import { Platform } from 'react-native';

import {
  isEnergyConsistent, isPlausiblePer100, normalizeBarcode, rankFoods, type Food, type Portion, type Unit,
} from '@/domain/food';

/**
 * Open Food Facts, Datenbank unter ODbL. Regeln des Projekts: Quelle nennen, höchstens etwa zehn
 * Suchen pro Minute und keine Suche bei jedem Tastendruck. Deshalb wird nur auf Wunsch gesucht.
 */
const HOST = 'https://world.openfoodfacts.org';
const FIELDS =
  'code,product_name,product_name_de,brands,quantity,serving_quantity,serving_quantity_unit,nutriments';
const TIMEOUT_MS = 12_000;

export const productPage = (barcode: string) => `${HOST}/product/${barcode}`;

export type LookupProblem = 'busy' | 'unreachable';
export class LookupError extends Error {
  /** `limited`: ausdrücklich zu viele Anfragen, also nicht sofort wiederholen. */
  constructor(readonly problem: LookupProblem, readonly limited = false) {
    super(problem);
  }
}

type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** Die Datenbank liefert Zahlen teils als Text. */
const number = (v: unknown): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const round1 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 10) / 10);

export type ParsedProduct = { name: string; food?: Food };

/** `food` fehlt, wenn die Kalorien fehlen oder die Werte nicht stimmen können. */
export function parseProduct(raw: unknown): ParsedProduct | undefined {
  if (!isRaw(raw)) return undefined;
  const barcode = normalizeBarcode(text(raw.code) || String(raw.code ?? ''));
  const name = (text(raw.product_name_de) || text(raw.product_name)).slice(0, 80);
  if (!barcode) return undefined;

  const n = isRaw(raw.nutriments) ? raw.nutriments : {};
  const kilojoule = number(n['energy-kj_100g']) ?? number(n.energy_100g);
  const kcal = number(n['energy-kcal_100g']) ?? (kilojoule === undefined ? undefined : kilojoule / 4.184);
  if (!name || kcal === undefined) return { name };

  const per100: Food['per100'] = { kcal: Math.round(kcal) };
  const carbs = round1(number(n.carbohydrates_100g));
  const protein = round1(number(n.proteins_100g));
  const fat = round1(number(n.fat_100g));
  if (carbs !== undefined) per100.carbs = carbs;
  if (protein !== undefined) per100.protein = protein;
  if (fat !== undefined) per100.fat = fat;
  if (!isPlausiblePer100(per100) || !isEnergyConsistent(per100)) return { name };

  const liquid = /\d\s*(ml|cl|dl|l|liter|litre)\b/i.test(text(raw.quantity)) || text(raw.serving_quantity_unit) === 'ml';
  const unit: Unit = liquid ? 'ml' : 'g';
  const serving = round1(number(raw.serving_quantity));
  const portions: Portion[] = serving && serving <= 2000 ? [{ label: 'serving', amount: serving }] : [];
  const brand = text(raw.brands).split(',')[0].trim().slice(0, 60);
  return { name, food: { id: `off:${barcode}`, barcode, name, ...(brand && { brand }), unit, per100, portions } };
}

const RETRY_MS = 2500;

/** Der Dienst lehnt einzelne Anfragen kurz mit 503 ab. Ein zweiter Versuch reicht meistens. */
async function request(path: string, signal?: AbortSignal) {
  try {
    return await requestOnce(path, signal);
  } catch (error) {
    if (!(error instanceof LookupError) || error.problem !== 'busy' || error.limited) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    if (signal?.aborted) throw error;
    return requestOnce(path, signal);
  }
}

async function requestOnce(path: string, signal?: AbortSignal): Promise<{ status: number; body: unknown }> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, TIMEOUT_MS);
  signal?.addEventListener('abort', stop);
  try {
    const response = await fetch(`${HOST}${path}`, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      // Browser erlauben keinen eigenen User-Agent.
      headers: Platform.OS === 'web' ? {} : { 'User-Agent': 'Tellerruh/0.1' },
    });
    if (response.status === 429) throw new LookupError('busy', true);
    if (response.status === 503) throw new LookupError('busy');
    if (!response.ok && response.status !== 404) throw new LookupError('unreachable');
    return { status: response.status, body: await response.json().catch(() => undefined) };
  } catch (error) {
    throw error instanceof LookupError ? error : new LookupError('unreachable');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

/** Sucht zuerst Produkte aus Deutschland, ohne Treffer dann überall. */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<Food[]> {
  const german = await searchPage(query, { tagtype_0: 'countries', tag_contains_0: 'contains', tag_0: 'germany' }, signal);
  return german.length > 0 ? german : searchPage(query, {}, signal);
}

async function searchPage(query: string, filter: Record<string, string>, signal?: AbortSignal): Promise<Food[]> {
  const params = new URLSearchParams({
    search_terms: query, search_simple: '1', action: 'process', json: '1', page_size: '24', lc: 'de', fields: FIELDS,
    ...filter,
  });
  const { body } = await request(`/cgi/search.pl?${params}`, signal);
  if (!isRaw(body) || !Array.isArray(body.products)) throw new LookupError('unreachable');
  const foods = body.products.map((p) => parseProduct(p)?.food).filter((f): f is Food => f !== undefined);
  return rankFoods([...new Map(foods.map((f) => [f.id, f])).values()], query);
}

/** undefined: Das Produkt ist dort unbekannt. */
export async function fetchProduct(barcode: string, signal?: AbortSignal): Promise<ParsedProduct | undefined> {
  const { status, body } = await request(`/api/v2/product/${barcode}?fields=${FIELDS}&lc=de`, signal);
  if (status === 404) return undefined;
  if (!isRaw(body)) throw new LookupError('unreachable');
  if (!isRaw(body.product)) return undefined;
  return parseProduct({ code: barcode, ...body.product });
}
