import { LIMITS } from './limits';

export const FORMULA_SEXES = ['female', 'male', 'average'] as const;
export const SITUATIONS = ['none', 'pregnant', 'breastfeeding'] as const;
export const ACTIVITIES = ['low', 'light', 'moderate', 'high'] as const;
export const GOALS = ['maintain', 'lose', 'gain'] as const;

/** Variante der Mifflin-St-Jeor-Formel, keine Aussage über die Identität. */
export type FormulaSex = (typeof FORMULA_SEXES)[number];
export type Situation = (typeof SITUATIONS)[number];
export type Activity = (typeof ACTIVITIES)[number];
export type Goal = (typeof GOALS)[number];

export type Consent = { version: number; givenAt: string };

/**
 * Gespeichert wird der Abstand zum Verbrauch und nicht die fertige Zahl. So werden die Grenzen nach
 * jeder Profiländerung neu angewendet.
 */
export type Plan = { goal: Goal; offsetKcal: number; carbsPercent: number; fatPercent: number };

export type ProfileDraft = {
  consent?: Consent;
  age?: number;
  formulaSex?: FormulaSex;
  situation?: Situation;
  heightCm?: number;
  weightKg?: number;
  activity?: Activity;
  goal?: Goal;
  /** Nur bei den Zielen „lose“ und „gain“. */
  targetWeightKg?: number;
  /** Eigene Anpassung des Tagesziels, siehe energy.ts. */
  plan?: Plan;
  completedAt?: string;
};

/** Erhöhen, sobald sich der Einwilligungstext inhaltlich ändert: Dann wird erneut gefragt. */
export const CONSENT_VERSION = 3;

/** Liest „72,5“ und „72.5“. Alles Mehrdeutige ergibt undefined. */
export function parseDecimal(input: string): number | undefined {
  const text = input.trim().replace(',', '.');
  return /^\d{1,3}(\.\d{1,2})?$/.test(text) ? Number(text) : undefined;
}

export function parseWhole(input: string): number | undefined {
  const text = input.trim();
  return /^\d{1,3}$/.test(text) ? Number(text) : undefined;
}

export type AgeCheck = 'ok' | 'invalid' | 'underage';

export function checkAge(age: number | undefined): AgeCheck {
  if (age === undefined || !Number.isInteger(age) || age < 1 || age > LIMITS.maxAge) return 'invalid';
  return age < LIMITS.minAge ? 'underage' : 'ok';
}

const within = (value: number | undefined, range: { min: number; max: number }): value is number =>
  value !== undefined && value >= range.min && value <= range.max;

export const isValidHeight = (cm: number | undefined) => within(cm, LIMITS.heightCm);
export const isValidWeight = (kg: number | undefined) => within(kg, LIMITS.weightKg);

export function bmi(weightKg: number, heightCm: number): number {
  return weightKg / (heightCm / 100) ** 2;
}

/** Kleinstes Gewicht mit BMI >= 18,5, auf 0,1 kg aufgerundet. */
export function lowestTargetWeight(heightCm: number): number {
  const exact = LIMITS.underweightBmi * (heightCm / 100) ** 2;
  return Math.ceil(Number((exact * 10).toFixed(6))) / 10;
}

/** Warum ein Ziel gerade nicht angeboten wird. */
export type GoalBlock = 'pregnant' | 'breastfeeding' | 'underweight' | 'nearUnderweight';

type GoalBasis = Pick<ProfileDraft, 'situation' | 'heightCm' | 'weightKg'>;

export function goalBlock(goal: Goal, basis: GoalBasis): GoalBlock | undefined {
  if (goal === 'maintain') return undefined;
  // Schwangerschaft und Stillzeit: keine Gewichtsziele in beide Richtungen.
  if (basis.situation === 'pregnant' || basis.situation === 'breastfeeding') return basis.situation;
  if (goal === 'gain' || basis.heightCm === undefined || basis.weightKg === undefined) return undefined;
  if (bmi(basis.weightKg, basis.heightCm) < LIMITS.underweightBmi) return 'underweight';
  const highestTarget = basis.weightKg - LIMITS.minTargetDifferenceKg;
  return highestTarget < lowestTargetWeight(basis.heightCm) ? 'nearUnderweight' : undefined;
}

export type TargetCheck = 'ok' | 'invalid' | 'notBelowCurrent' | 'notAboveCurrent' | 'tooLow';

export function checkTarget(
  goal: 'lose' | 'gain',
  target: number | undefined,
  weightKg: number,
  heightCm: number,
): TargetCheck {
  if (!isValidWeight(target)) return 'invalid';
  if (goal === 'gain') {
    return target! >= weightKg + LIMITS.minTargetDifferenceKg ? 'ok' : 'notAboveCurrent';
  }
  if (target! > weightKg - LIMITS.minTargetDifferenceKg) return 'notBelowCurrent';
  return target! < lowestTargetWeight(heightCm) ? 'tooLow' : 'ok';
}

export const STEPS = ['consent', 'age', 'sex', 'situation', 'body', 'activity', 'goal'] as const;
export type Step = (typeof STEPS)[number];

export function isStepComplete(step: Step, d: ProfileDraft): boolean {
  switch (step) {
    case 'consent':
      return d.consent?.version === CONSENT_VERSION;
    case 'age':
      return checkAge(d.age) === 'ok';
    case 'sex':
      return FORMULA_SEXES.includes(d.formulaSex!);
    case 'situation':
      return SITUATIONS.includes(d.situation!);
    case 'body':
      return isValidHeight(d.heightCm) && isValidWeight(d.weightKg);
    case 'activity':
      return ACTIVITIES.includes(d.activity!);
    case 'goal': {
      if (!GOALS.includes(d.goal!) || !isStepComplete('body', d)) return false;
      if (d.goal === 'maintain') return true;
      return (
        !goalBlock(d.goal!, d) &&
        checkTarget(d.goal as 'lose' | 'gain', d.targetWeightKg, d.weightKg!, d.heightCm!) === 'ok'
      );
    }
  }
}

/** Auch nach Korrekturen wird jeder Schritt neu geprüft, damit kein altes Ziel gültig bleibt. */
export const firstOpenStep = (d: ProfileDraft): Step | undefined =>
  STEPS.find((step) => !isStepComplete(step, d));
