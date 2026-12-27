import {
  basalRate, dailyTarget, kcalRange, macroGrams, macroPercents, proteinReference, weeklyChangeKg,
  type CompleteProfile,
} from './energy';
import { LIMITS } from './limits';
import { ACTIVITIES, FORMULA_SEXES, GOALS, goalBlock } from './profile';

const base: CompleteProfile = {
  age: 34, formulaSex: 'female', situation: 'none', heightCm: 170, weightKg: 75, activity: 'light',
  goal: 'maintain',
};

describe('Grundumsatz nach Mifflin-St Jeor', () => {
  // Von Hand: 750 + 1062,5 − 170 = 1642,5, dann + 5 / − 161 / − 78
  test.each([['male', 1647.5], ['female', 1481.5], ['average', 1564.5]] as const)('%s', (formulaSex, kcal) => {
    expect(basalRate({ ...base, formulaSex })).toBe(kcal);
  });
});

describe('Tagesziel', () => {
  test('Halten entspricht dem gerundeten Verbrauch', () => {
    // 1481,5 × 1,6 = 2370,4
    expect(dailyTarget(base)).toMatchObject({ basal: 1480, expenditure: 2370, kcal: 2370, offsetKcal: 0 });
  });
  test('Vorschläge für Abnehmen und Zunehmen', () => {
    expect(dailyTarget({ ...base, goal: 'lose' })!.kcal).toBe(2070);
    expect(dailyTarget({ ...base, goal: 'gain' })!.kcal).toBe(2670);
  });
  test.each(['pregnant', 'breastfeeding'] as const)('%s: keine Zahl', (situation) => {
    expect(dailyTarget({ ...base, situation })).toBeUndefined();
  });
  test('Untergrenze hebt das Ziel an', () => {
    // 450 + 937,5 − 350 − 161 = 876,5; × 1,4 = 1227,1
    const small = { ...base, weightKg: 45, heightCm: 150, age: 70, activity: 'low', goal: 'lose' } as const;
    expect(dailyTarget(small)).toMatchObject({ expenditure: 1230, kcal: 1200, raisedToFloor: true });
  });
  test('eine Anpassung gilt nur für ihr Ziel, die Nährstoffe bleiben', () => {
    const plan = { goal: 'lose', offsetKcal: -450, carbsPercent: 45, fatPercent: 30 } as const;
    expect(dailyTarget({ ...base, goal: 'lose', plan })!.kcal).toBe(1920);
    expect(dailyTarget({ ...base, goal: 'gain', plan })).toMatchObject({ kcal: 2670, percents: { carbs: 45 } });
  });
  test('Formelalter', () => {
    expect([18, 19, 78, 79].map((age) => dailyTarget({ ...base, age })!.outsideFormulaAge))
      .toEqual([true, false, false, true]);
  });
});

test('Schutzgrenzen halten für alle Profile, auch bei extremen gespeicherten Werten', () => {
  let checked = 0;
  for (const formulaSex of FORMULA_SEXES)
    for (const activity of ACTIVITIES)
      for (const goal of GOALS)
        for (const age of [18, 45, 80, 110])
          for (const heightCm of [120, 150, 170, 200, 230])
            for (const weightKg of [30, 45, 54, 70, 120, 350])
              for (const offsetKcal of [-99999, 0, 99999]) {
                const p = {
                  ...base, formulaSex, activity, goal, age, heightCm, weightKg,
                  plan: { goal, offsetKcal, carbsPercent: 999, fatPercent: -5 },
                };
                const target = dailyTarget(p)!;
                const floor = LIMITS.minDailyKcal[formulaSex];
                const problems = [
                  target.kcal < floor && 'unter der Untergrenze',
                  target.kcal < target.expenditure - 500 && 'Defizit zu groß',
                  target.kcal > Math.max(floor, target.expenditure + 500) && 'Überschuss zu groß',
                  goalBlock('lose', p) && target.kcal < target.expenditure && 'Defizit trotz Sperre',
                  goal === 'gain' && target.kcal < target.expenditure && 'Defizit beim Zunehmen',
                  target.percents.carbs + target.percents.fat + target.percents.protein !== 100 && 'Summe',
                ].filter(Boolean);
                if (problems.length) throw new Error(`${problems} ${JSON.stringify(p)}`);
                checked++;
              }
  expect(checked).toBe(12960);
});

test('Untergewicht: Halten erlaubt nur mehr, nicht weniger', () => {
  expect(kcalRange({ ...base, weightKg: 50 }, 2000)).toEqual({ min: 2000, max: 2500 });
  expect(kcalRange(base, 2000)).toEqual({ min: 1800, max: 2200 });
  expect(kcalRange({ ...base, goal: 'lose' }, 2000)).toEqual({ min: 1500, max: 2000 });
});

describe('Nährstoffe', () => {
  test('Gramm aus Energieanteil', () => {
    expect(macroGrams(2000, 'carbs', 50)).toBe(250);
    expect(macroGrams(2000, 'protein', 20)).toBe(100);
    expect(macroGrams(2000, 'fat', 30)).toBe(67);
  });
  test('Verteilung bleibt im Rahmen', () => {
    expect(macroPercents(50, 30)).toEqual({ carbs: 50, fat: 30, protein: 20 });
    expect(macroPercents(60, 35)).toEqual({ carbs: 55, fat: 35, protein: 10 });
    expect(macroPercents(45, 20)).toEqual({ carbs: 45, fat: 20, protein: 35 });
  });
  test('Richtwert für Eiweiß', () => {
    expect(proteinReference({ age: 34, weightKg: 70, heightCm: 170 })).toBe(56);
    expect(proteinReference({ age: 65, weightKg: 70, heightCm: 170 })).toBe(70);
    // BMI 25 bei 170 cm sind 72,25 kg
    expect(proteinReference({ age: 34, weightKg: 150, heightCm: 170 })).toBe(58);
  });
});

test('größtes Defizit entspricht höchstens 0,5 kg pro Woche', () => {
  expect((LIMITS.maxDailyDeficitKcal * 7) / 7700).toBeLessThanOrEqual(0.5);
  expect(weeklyChangeKg(-500)).toBe(0.5);
  expect(weeklyChangeKg(-300)).toBe(0.3);
});
