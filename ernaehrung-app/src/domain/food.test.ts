import {
  favorites, isLibrary, isPlausiblePer100, normalizeBarcode, parseAmount, pruneLibrary, recents, scaleNutrition,
  searchLibrary, type Food, type Library, type LibraryItem,
} from './food';

const food = (id: string, name: string, brand?: string): Food => ({
  id, name, brand, unit: 'g', per100: { kcal: 100 }, portions: [],
});
const library = (...items: LibraryItem[]): Library => Object.fromEntries(items.map((i) => [i.food.id, i]));

describe('Portionen', () => {
  const oats = { kcal: 372, carbs: 58.7, protein: 13.5, fat: 7 };
  test('rechnet auf die Menge um', () => {
    expect(scaleNutrition(oats, 100)).toEqual(oats);
    expect(scaleNutrition(oats, 50)).toEqual({ kcal: 186, carbs: 29.4, protein: 6.8, fat: 3.5 });
    expect(scaleNutrition(oats, 0.5)).toEqual({ kcal: 2, carbs: 0.3, protein: 0.1, fat: 0 });
  });
  test('Unbekanntes bleibt unbekannt', () => {
    expect(scaleNutrition({ kcal: 40, fat: 0 }, 250)).toEqual({ kcal: 100, fat: 0 });
  });
  test.each([['150', 150], ['12,5', 12.5], ['5000', 5000], ['5001', undefined], ['0', undefined], ['', undefined],
    ['-3', undefined], ['1.500', undefined]])('Menge „%s“', (text, value) => expect(parseAmount(text)).toBe(value));
});

test('unmögliche Nährwerte werden erkannt', () => {
  expect(isPlausiblePer100({ kcal: 900, fat: 100 })).toBe(true);
  expect(isPlausiblePer100({ kcal: 3700 })).toBe(false);
  expect(isPlausiblePer100({ kcal: 400, carbs: 80, protein: 30 })).toBe(false);
  expect(isPlausiblePer100({ kcal: NaN })).toBe(false);
  expect(isPlausiblePer100({ kcal: 100, fat: -1 })).toBe(false);
});

describe('Barcode', () => {
  test.each([
    ['4006381333931', '4006381333931'], ['4006381333932', undefined], ['96385074', '96385074'],
    ['036000291452', '0036000291452'], ['4006 3813 33931', '4006381333931'], ['123', undefined], ['Haferflocken', undefined],
  ])('%s', (input, code) => expect(normalizeBarcode(input)).toBe(code));
});

describe('Vorrat', () => {
  const lib = library(
    { food: food('own:1', 'Süße Äpfel'), lastUsed: '2026-01-01' },
    { food: food('off:2', 'Apfelmus', 'Hof Grün'), lastUsed: '2026-01-03' },
    { food: food('off:3', 'Apfelsaft'), favorite: true },
  );
  const names = (items: LibraryItem[]) => items.map((i) => i.food.name);
  test('findet ohne Umlaute, über Wörter und Marken', () => {
    expect(names(searchLibrary(lib, 'apfel'))).toEqual(['Apfelsaft', 'Apfelmus', 'Süße Äpfel']);
    expect(names(searchLibrary(lib, 'SUSSE apf'))).toEqual(['Süße Äpfel']);
    expect(names(searchLibrary(lib, 'grün mus'))).toEqual(['Apfelmus']);
    expect(searchLibrary(lib, '  ')).toEqual([]);
  });
  test('Favoriten und zuletzt verwendet überschneiden sich nicht', () => {
    expect(names(favorites(lib))).toEqual(['Apfelsaft']);
    expect(names(recents(lib))).toEqual(['Apfelmus', 'Süße Äpfel']);
  });
  test('Aufräumen behält Eigenes, Favoriten und die 50 neuesten', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      food: food(`off:x${i}`, `F${i}`), lastUsed: `2026-02-${String(i).padStart(3, '0')}`,
    }));
    const result = pruneLibrary({ ...lib, ...library(...many) });
    expect(Object.keys(result)).toHaveLength(52);
    expect(result['own:1'] && result['off:3']).toBeTruthy();
    expect(result['off:2'] ?? result['off:x9']).toBeUndefined();
  });
  test('gespeicherte Daten werden geprüft', () => {
    expect(isLibrary(lib)).toBe(true);
    expect(isLibrary({ a: { food: food('b', 'x') } })).toBe(false);
    expect(isLibrary([])).toBe(false);
  });
});
