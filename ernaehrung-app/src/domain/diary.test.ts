import { addDays, dayToDate, isDay, toDay } from './day';
import { isEntry, parseGrams, parseKcal, sumEntries } from './diary';

describe('Summen', () => {
  test('leerer Tag', () => {
    expect(sumEntries([])).toEqual({ kcal: 0, grams: { carbs: 0, protein: 0, fat: 0 }, incomplete: 0 });
  });
  test('addiert Kalorien und Nährstoffe', () => {
    const total = sumEntries([
      { kcal: 350, carbs: 54.5, protein: 12, fat: 8.2 },
      { kcal: 120, carbs: 0, protein: 20.5, fat: 4 },
    ]);
    expect(total.kcal).toBe(470);
    expect(total.grams.carbs).toBeCloseTo(54.5);
    expect(total.grams.protein).toBeCloseTo(32.5);
    expect(total.grams.fat).toBeCloseTo(12.2);
    expect(total.incomplete).toBe(0);
  });
  test('fehlende Nährstoffe werden gezählt und nicht erfunden', () => {
    const total = sumEntries([{ kcal: 200 }, { kcal: 90, carbs: 20 }, { kcal: 10, carbs: 1, protein: 1, fat: 0 }]);
    expect(total).toMatchObject({ kcal: 300, grams: { carbs: 21, protein: 1, fat: 0 }, incomplete: 2 });
  });
});

describe('Eingaben', () => {
  test.each([['250', 250], [' 0 ', 0], ['5000', 5000], ['5001', undefined], ['', undefined], ['12,5', undefined],
    ['-5', undefined]])('Kalorien „%s“', (text, value) => expect(parseKcal(text)).toBe(value));
  test.each([['', undefined], ['12,5', 12.5], ['0', 0], ['500', 500], ['501', 'invalid'], ['x', 'invalid']])(
    'Gramm „%s“', (text, value) => expect(parseGrams(text)).toBe(value));
});

describe('Kalendertage', () => {
  test('Monats-, Jahres- und Schaltgrenzen', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  test('Zeitumstellung überspringt und verdoppelt keinen Tag', () => {
    let day = '2026-01-01';
    for (let i = 0; i < 365; i++) {
      const next = addDays(day, 1);
      expect(next > day).toBe(true);
      expect(addDays(next, -1)).toBe(day);
      day = next;
    }
    expect(day).toBe('2027-01-01');
  });
  test('kurz vor Mitternacht zählt der Ortstag', () => {
    expect(toDay(new Date(2026, 5, 3, 23, 59))).toBe('2026-06-03');
    expect(toDay(dayToDate('2026-06-03'))).toBe('2026-06-03');
  });
  test('Prüfung', () => {
    expect(isDay('2026-02-28')).toBe(true);
    expect([isDay('2026-02-30'), isDay('heute'), isDay(undefined)]).toEqual([false, false, false]);
  });
});

test('gespeicherte Einträge werden geprüft', () => {
  const entry = { id: 'a', name: '', meal: 'lunch', kcal: 10, createdAt: '', updatedAt: '' };
  expect(isEntry(entry)).toBe(true);
  expect(isEntry({ ...entry, kcal: '10' })).toBe(false);
  expect(isEntry({ ...entry, meal: 'brunch' })).toBe(false);
  expect(isEntry({ ...entry, fat: -1 })).toBe(false);
  expect(isEntry(null)).toBe(false);
});
