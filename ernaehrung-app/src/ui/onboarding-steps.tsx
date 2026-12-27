import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { LIMITS } from '@/domain/limits';
import {
  ACTIVITIES, CONSENT_VERSION, FORMULA_SEXES, GOALS, SITUATIONS, checkAge, checkTarget, goalBlock,
  isValidHeight, isValidWeight, lowestTargetWeight, parseDecimal, parseWhole,
  type GoalBlock, type ProfileDraft, type Step,
} from '@/domain/profile';
import { formatNumber, t } from '@/i18n';

import { Body, Checkbox, Choices, Notice, NumberField, Strong } from './components';

type Result = { changes: Partial<ProfileDraft> } | { message: string };
type StepForm = { content: (submit: () => void) => ReactNode; submit: () => Result };
/** `onEdit` blendet eine alte Meldung aus, sobald etwas geändert wird. */
type StepHook = (profile: ProfileDraft, onEdit: () => void) => StepForm;

const numberText = (value?: number) => (value === undefined ? '' : formatNumber(value));

function useField<T>(initial: T, onEdit: () => void) {
  const [value, setValue] = useState(initial);
  const change = (next: T) => {
    setValue(next);
    onEdit();
  };
  return [value, change] as const;
}

const useConsent: StepHook = (profile, onEdit) => {
  const current = profile.consent?.version === CONSENT_VERSION ? profile.consent : undefined;
  const [checked, setChecked] = useField(current !== undefined, onEdit);
  return {
    content: () => (
      <>
        {([1, 2, 3] as const).map((n) => (
          <View key={n}>
            <Strong>{t(`consent.point${n}.title`)}</Strong>
            <Body>{t(`consent.point${n}.text`)}</Body>
          </View>
        ))}
        <Checkbox label={t('consent.checkbox')} checked={checked} onChange={setChecked} />
      </>
    ),
    submit: () =>
      checked
        ? { changes: { consent: current ?? { version: CONSENT_VERSION, givenAt: new Date().toISOString() } } }
        : { message: t('consent.missing') },
  };
};

const useAge: StepHook = (profile, onEdit) => {
  const [text, setText] = useField(numberText(profile.age), onEdit);
  return {
    content: (submit) => (
      <NumberField autoFocus label={t('age.label')} unit={t('age.unit')} value={text} onChange={setText}
        onSubmit={submit} />
    ),
    submit: () => {
      const age = parseWhole(text);
      return checkAge(age) === 'invalid' ? { message: t('age.invalid') } : { changes: { age } };
    },
  };
};

const useSex: StepHook = (profile, onEdit) => {
  const [value, setValue] = useField(profile.formulaSex, onEdit);
  return {
    content: () => (
      <Choices label={t('sex.title')} value={value} onChange={setValue}
        options={FORMULA_SEXES.map((v) => ({
          value: v, label: t(`sex.${v}`), hint: v === 'average' ? t('sex.average.hint') : undefined,
        }))} />
    ),
    submit: () => (value ? { changes: { formulaSex: value } } : { message: t('choice.missing') }),
  };
};

const useSituation: StepHook = (profile, onEdit) => {
  const [value, setValue] = useField(profile.situation, onEdit);
  return {
    content: () => (
      <Choices label={t('situation.title')} value={value} onChange={setValue}
        options={SITUATIONS.map((v) => ({ value: v, label: t(`situation.${v}`) }))} />
    ),
    submit: () => (value ? { changes: { situation: value } } : { message: t('choice.missing') }),
  };
};

const useBody: StepHook = (profile, onEdit) => {
  const [height, setHeight] = useField(numberText(profile.heightCm), onEdit);
  const [weight, setWeight] = useField(numberText(profile.weightKg), onEdit);
  return {
    content: (submit) => (
      <>
        <NumberField autoFocus decimal label={t('body.height')} unit="cm" value={height} onChange={setHeight} />
        <NumberField decimal label={t('body.weight')} unit="kg" value={weight} onChange={setWeight}
          onSubmit={submit} />
      </>
    ),
    submit: () => {
      const heightCm = parseDecimal(height);
      const weightKg = parseDecimal(weight);
      if (!isValidHeight(heightCm)) return { message: t('body.height.invalid', LIMITS.heightCm) };
      if (!isValidWeight(weightKg)) return { message: t('body.weight.invalid', LIMITS.weightKg) };
      return { changes: { heightCm, weightKg } };
    },
  };
};

const useActivity: StepHook = (profile, onEdit) => {
  const [value, setValue] = useField(profile.activity, onEdit);
  return {
    content: () => (
      <Choices label={t('activity.title')} value={value} onChange={setValue}
        options={ACTIVITIES.map((v) => ({ value: v, label: t(`activity.${v}`), hint: t(`activity.${v}.hint`) }))} />
    ),
    submit: () => (value ? { changes: { activity: value } } : { message: t('choice.missing') }),
  };
};

const useGoal: StepHook = (profile, onEdit) => {
  const { heightCm = 0, weightKg = 0 } = profile;
  const [goal, setGoal] = useField(
    profile.goal && !goalBlock(profile.goal, profile) ? profile.goal : undefined, onEdit);
  const [target, setTarget] = useField(numberText(profile.targetWeightKg), onEdit);

  const blocks = [...new Set(GOALS.map((g) => goalBlock(g, profile)))].filter(
    (b): b is GoalBlock => b !== undefined);
  const min = formatNumber(goal === 'lose' ? lowestTargetWeight(heightCm) : weightKg + LIMITS.minTargetDifferenceKg);
  const max = formatNumber(goal === 'lose' ? weightKg - LIMITS.minTargetDifferenceKg : LIMITS.weightKg.max);

  return {
    content: (submit) => (
      <>
        <Choices label={t('goal.title')} value={goal} onChange={setGoal}
          options={GOALS.map((v) => ({
            value: v, label: t(`goal.${v}`), hint: t(`goal.${v}.hint`), disabled: goalBlock(v, profile) !== undefined,
          }))} />
        {blocks.map((b) => <Notice key={b}>{t(`goal.block.${b}`)}</Notice>)}
        {(goal === 'lose' || goal === 'gain') && (
          <NumberField decimal label={t('goal.target')} unit="kg" value={target} onChange={setTarget}
            onSubmit={submit} hint={goal === 'lose' ? t('goal.target.range', { min, max }) : undefined} />
        )}
      </>
    ),
    submit: () => {
      if (!goal) return { message: t('choice.missing') };
      if (goal === 'maintain') return { changes: { goal, targetWeightKg: undefined } };
      const targetWeightKg = parseDecimal(target);
      const check = checkTarget(goal, targetWeightKg, weightKg, heightCm);
      return check === 'ok'
        ? { changes: { goal, targetWeightKg } }
        : { message: t(`goal.target.${check}`, { min, max }) };
    },
  };
};

export const stepForms: Record<Step, StepHook> = {
  consent: useConsent, age: useAge, sex: useSex, situation: useSituation, body: useBody,
  activity: useActivity, goal: useGoal,
};
