import { LIMITS } from './limits';
import {
  bmi, goalBlock, type Activity, type FormulaSex, type ProfileDraft,
} from './profile';

/** Mifflin-St Jeor (1990). „average“ ist der Mittelwert beider Konstanten, eine eigene Näherung. */
const SEX_CONSTANT: Record<FormulaSex, number> = { male: 5, female: -161, average: -78 };

/** PAL-Werte, angelehnt an die D-A-CH-Referenzwerte. Quellen: docs/grenzwerte.md */
export const ACTIVITY_FACTOR: Record<Activity, number> = { low: 1.4, light: 1.6, moderate: 1.8, high: 2 };

export const KCAL_PER_GRAM = { carbs: 4, protein: 4, fat: 9 } as const;
export type Macro = keyof typeof KCAL_PER_GRAM;
export const MACROS: Macro[] = ['carbs', 'protein', 'fat'];

export const DEFAULT_MACROS = { carbsPercent: 50, fatPercent: 30 };
const DEFAULT_OFFSET = { maintain: 0, lose: -300, gain: 300 } as const;

/** Faustregel für Körperfett. Überschätzt die Abnahme über längere Zeit. */
const KCAL_PER_KG = 7700;

type Range = { min: number; max: number };
export const clamp = (value: number, { min, max }: Range) => Math.min(max, Math.max(min, value));
const roundTo10 = (value: number) => Math.round(value / 10) * 10;

export type CompleteProfile = ProfileDraft &
  Required<Pick<ProfileDraft, 'age' | 'formulaSex' | 'situation' | 'heightCm' | 'weightKg' | 'activity' | 'goal'>>;

export function basalRate(p: Pick<CompleteProfile, 'weightKg' | 'heightCm' | 'age' | 'formulaSex'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + SEX_CONSTANT[p.formulaSex];
}

/** Erlaubte Tagesziele. Wer nicht abnehmen soll, kann auch über Umwege nicht unter den Verbrauch. */
export function kcalRange(p: CompleteProfile, expenditure: number): Range {
  const floor = LIMITS.minDailyKcal[p.formulaSex];
  const mayGoLower = goalBlock('lose', p) === undefined;
  let below = 0;
  let above: number = LIMITS.maxDailySurplusKcal;
  if (p.goal === 'lose') {
    below = mayGoLower ? LIMITS.maxDailyDeficitKcal : 0;
    above = 0;
  } else if (p.goal === 'maintain' && mayGoLower) {
    below = above = LIMITS.maintainLeewayKcal;
  }
  const min = Math.max(floor, expenditure - below);
  return { min, max: Math.max(min, expenditure + above) };
}

export type MacroPercents = Record<Macro, number>;

/** Bringt jede Verteilung in den erlaubten Rahmen. Die Summe ist immer 100. */
export function macroPercents(carbsPercent: number, fatPercent: number): MacroPercents {
  const fat = clamp(fatPercent, LIMITS.fatPercent);
  const carbs = clamp(
    clamp(carbsPercent, LIMITS.carbsPercent),
    { min: 100 - fat - LIMITS.proteinPercent.max, max: 100 - fat - LIMITS.proteinPercent.min },
  );
  return { carbs, fat, protein: 100 - carbs - fat };
}

export const macroGrams = (kcal: number, macro: Macro, percent: number) =>
  Math.round((kcal * percent) / 100 / KCAL_PER_GRAM[macro]);

/**
 * Richtwert für Eiweiß: 0,8 g je kg, ab 65 Jahren 1,0 g. Bei höherem Gewicht zählt das Gewicht bei
 * BMI 25, weil sich der Bedarf nicht am Körperfett orientiert.
 */
export function proteinReference(p: Pick<CompleteProfile, 'age' | 'weightKg' | 'heightCm'>): number {
  const weight = p.weightKg / Math.max(1, bmi(p.weightKg, p.heightCm) / 25);
  return Math.round(weight * (p.age >= 65 ? 1 : 0.8));
}

export type DailyTarget = {
  basal: number;
  factor: number;
  expenditure: number;
  range: Range;
  kcal: number;
  offsetKcal: number;
  percents: MacroPercents;
  grams: Record<Macro, number>;
  /** Der Wunschwert lag unter der Untergrenze und wurde angehoben. */
  raisedToFloor: boolean;
  outsideFormulaAge: boolean;
  proteinReference: number;
};

/** undefined in Schwangerschaft und Stillzeit: Dann zeigt die App bewusst keine Zahl. */
export function dailyTarget(p: CompleteProfile): DailyTarget | undefined {
  const { plan } = p;
  if (p.situation !== 'none') return undefined;

  const basalExact = basalRate(p);
  const factor = ACTIVITY_FACTOR[p.activity];
  const expenditure = roundTo10(basalExact * factor);
  const range = kcalRange(p, expenditure);

  // Eine Anpassung gilt nur für das Ziel, für das sie gemacht wurde.
  const wanted =
    expenditure +
    (plan?.goal === p.goal && Number.isFinite(plan.offsetKcal) ? plan.offsetKcal : DEFAULT_OFFSET[p.goal]);
  const kcal = clamp(wanted, range);
  const percents = macroPercents(
    plan?.carbsPercent ?? DEFAULT_MACROS.carbsPercent, plan?.fatPercent ?? DEFAULT_MACROS.fatPercent);

  return {
    basal: roundTo10(basalExact),
    factor,
    expenditure,
    range,
    kcal,
    offsetKcal: kcal - expenditure,
    percents,
    grams: {
      carbs: macroGrams(kcal, 'carbs', percents.carbs),
      protein: macroGrams(kcal, 'protein', percents.protein),
      fat: macroGrams(kcal, 'fat', percents.fat),
    },
    raisedToFloor: wanted < LIMITS.minDailyKcal[p.formulaSex],
    outsideFormulaAge: p.age < LIMITS.formulaAge.min || p.age > LIMITS.formulaAge.max,
    proteinReference: proteinReference(p),
  };
}

/** Rechnerische Gewichtsänderung pro Woche in kg, auf 0,1 gerundet. */
export const weeklyChangeKg = (offsetKcal: number) => Math.round((Math.abs(offsetKcal) * 7 * 10) / KCAL_PER_KG) / 10;
