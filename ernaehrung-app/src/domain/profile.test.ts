import {
  CONSENT_VERSION, bmi, checkAge, checkTarget, firstOpenStep, goalBlock, lowestTargetWeight,
  parseDecimal, parseWhole, type ProfileDraft,
} from './profile';

const complete: ProfileDraft = {
  consent: { version: CONSENT_VERSION, givenAt: '2026-01-01T00:00:00.000Z' },
  age: 34, formulaSex: 'female', situation: 'none', heightCm: 170, weightKg: 75,
  activity: 'light', goal: 'lose', targetWeightKg: 68,
};

describe('Zahleneingabe', () => {
  test.each([['72,5', 72.5], ['72.5', 72.5], [' 80 ', 80], ['', undefined], ['7,', undefined],
    ['1.234,5', undefined], ['-70', undefined], ['abc', undefined]])('%s', (text, value) => {
    expect(parseDecimal(text)).toBe(value);
  });
  test('ganze Zahlen', () => {
    expect(parseWhole('34')).toBe(34);
    expect(parseWhole('34,5')).toBeUndefined();
  });
});

describe('Alter', () => {
  test.each([[17, 'underage'], [18, 'ok'], [110, 'ok'], [111, 'invalid'], [0, 'invalid'],
    [undefined, 'invalid']] as const)('%s ergibt %s', (age, result) => {
    expect(checkAge(age)).toBe(result);
  });
});

describe('BMI', () => {
  test('Referenzwert', () => expect(bmi(70, 175)).toBeCloseTo(22.857, 3));
  test('exakter Grenzwert wird nicht durch Rundungsfehler erhöht', () => {
    expect(lowestTargetWeight(200)).toBe(74);
  });
  test('niedrigstes Zielgewicht liegt für jede Größe knapp auf oder über 18,5', () => {
    for (let cm = 120; cm <= 230; cm++) {
      const kg = lowestTargetWeight(cm);
      expect(bmi(kg, cm)).toBeGreaterThanOrEqual(18.5 - 1e-6);
      expect(bmi(kg - 0.1, cm)).toBeLessThan(18.5);
    }
  });
});

describe('Ziele', () => {
  const body = { heightCm: 170, weightKg: 75 };
  test.each(['pregnant', 'breastfeeding'] as const)('%s: keine Gewichtsziele', (situation) => {
    expect(goalBlock('lose', { ...body, situation })).toBe(situation);
    expect(goalBlock('gain', { ...body, situation })).toBe(situation);
    expect(goalBlock('maintain', { ...body, situation })).toBeUndefined();
  });
  test('Untergewicht: Abnehmen gesperrt, Zunehmen möglich', () => {
    const basis = { heightCm: 170, weightKg: 53, situation: 'none' as const };
    expect(goalBlock('lose', basis)).toBe('underweight');
    expect(goalBlock('gain', basis)).toBeUndefined();
  });
  test('knapp über der Grenze gibt es kein zulässiges Zielgewicht', () => {
    expect(goalBlock('lose', { heightCm: 170, weightKg: 53.9 })).toBe('nearUnderweight');
    expect(goalBlock('lose', { heightCm: 170, weightKg: 54 })).toBeUndefined();
  });
  test('Zielgewicht', () => {
    expect(checkTarget('lose', 53.5, 75, 170)).toBe('ok');
    expect(checkTarget('lose', 53.4, 75, 170)).toBe('tooLow');
    expect(checkTarget('lose', 75, 75, 170)).toBe('notBelowCurrent');
    expect(checkTarget('gain', 75, 75, 170)).toBe('notAboveCurrent');
    expect(checkTarget('gain', 80, 75, 170)).toBe('ok');
    expect(checkTarget('gain', undefined, 75, 170)).toBe('invalid');
  });
});

describe('Ablauf', () => {
  test('Start und Ende', () => {
    expect(firstOpenStep({})).toBe('consent');
    expect(firstOpenStep(complete)).toBeUndefined();
  });
  test('alte Einwilligung wird erneut abgefragt', () => {
    expect(firstOpenStep({ ...complete, consent: { version: 0, givenAt: '' } })).toBe('consent');
  });
  test('spätere Korrekturen machen ein unzulässiges Ziel ungültig', () => {
    expect(firstOpenStep({ ...complete, situation: 'pregnant' })).toBe('goal');
    expect(firstOpenStep({ ...complete, weightKg: 52 })).toBe('goal');
    expect(firstOpenStep({ ...complete, heightCm: 195 })).toBe('goal');
  });
});
