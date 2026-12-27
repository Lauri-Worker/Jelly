import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  DEFAULT_MACROS, clamp, dailyTarget, macroPercents, weeklyChangeKg, type CompleteProfile,
} from '@/domain/energy';
import { firstOpenStep, type Plan } from '@/domain/profile';
import { formatKcal, formatNumber, t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Notice, Screen, Title } from '@/ui/components';
import { MacroBar, MacroRow, SectionTitle, Stepper } from '@/ui/target-parts';
import { fonts, usePalette } from '@/ui/theme';

const KCAL_STEP = 50;
const PERCENT_STEP = 5;

export default function AdjustTarget() {
  const { profile } = useProfile();
  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;
  if (profile.situation !== 'none') return <Redirect href="/goal" />;
  return <Form profile={profile as CompleteProfile} />;
}

function Form({ profile }: { profile: CompleteProfile }) {
  const { update } = useProfile();
  const c = usePalette();
  const [plan, setPlan] = useState<Plan | undefined>(profile.plan);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const target = dailyTarget({ ...profile, plan })!;
  const { kcal, range, percents, expenditure } = target;

  const change = (next: { kcal?: number; carbs?: number; fat?: number }) =>
    setPlan({
      goal: profile.goal,
      offsetKcal: (next.kcal ?? kcal) - expenditure,
      carbsPercent: next.carbs ?? percents.carbs,
      fatPercent: next.fat ?? percents.fat,
    });
  // Ein Schritt ist nur möglich, wenn die Verteilung danach genau so erlaubt ist.
  const allowed = (carbs: number, fat: number) => {
    const p = macroPercents(carbs, fat);
    return p.carbs === carbs && p.fat === fat;
  };
  const { carbs, fat } = percents;

  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await update({ plan });
      router.dismissTo('/goal');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const change7 = weeklyChangeKg(target.offsetKcal);
  const pace = change7 === 0
    ? t('adjust.pace.none')
    : t(target.offsetKcal < 0 ? 'adjust.pace.lose' : 'adjust.pace.gain', { kg: formatNumber(change7) });
  const isSuggestion = kcal === dailyTarget({ ...profile, plan: undefined })!.kcal &&
    carbs === DEFAULT_MACROS.carbsPercent && fat === DEFAULT_MACROS.fatPercent;

  return (
    <Screen header={<BackButton fallback="/goal" />} footer={
      <>
        {failed && <Notice announce>{t('error.save')}</Notice>}
        <Button label={t('common.save')} busy={busy} onPress={() => void save()} />
      </>
    }>
      <Title>{t('adjust.title')}</Title>
      <Body>{t('adjust.text')}</Body>

      <SectionTitle>{t('adjust.kcal')}</SectionTitle>
      <View style={styles.kcal}>
        <Text accessibilityLiveRegion="polite" style={[styles.number, { color: c.ink }]}>
          {formatKcal(kcal)}<Text style={[styles.unit, { color: c.muted }]}> kcal</Text>
        </Text>
        <Stepper field={t('adjust.kcal')} canLess={kcal > range.min} canMore={kcal < range.max}
          onLess={() => change({ kcal: clamp(kcal - KCAL_STEP, range) })}
          onMore={() => change({ kcal: clamp(kcal + KCAL_STEP, range) })} />
      </View>
      <Body small>
        {range.min === range.max
          ? t('adjust.kcal.fixed')
          : t('adjust.kcal.range', { min: formatKcal(range.min), max: formatKcal(range.max) })}
      </Body>
      <Body small>{pace}</Body>

      <SectionTitle>{t('adjust.macros')}</SectionTitle>
      <Body small>{t('adjust.macros.text')}</Body>
      <MacroBar target={target} />
      <MacroRow macro="carbs" target={target}>
        <Stepper field={t('macro.carbs')}
          canLess={allowed(carbs - PERCENT_STEP, fat)} canMore={allowed(carbs + PERCENT_STEP, fat)}
          onLess={() => change({ carbs: carbs - PERCENT_STEP })} onMore={() => change({ carbs: carbs + PERCENT_STEP })} />
      </MacroRow>
      <MacroRow macro="protein" target={target} />
      <MacroRow macro="fat" target={target}>
        <Stepper field={t('macro.fat')}
          canLess={allowed(carbs, fat - PERCENT_STEP)} canMore={allowed(carbs, fat + PERCENT_STEP)}
          onLess={() => change({ fat: fat - PERCENT_STEP })} onMore={() => change({ fat: fat + PERCENT_STEP })} />
      </MacroRow>
      {target.grams.protein < target.proteinReference && (
        <Notice>{t('note.protein', { grams: target.proteinReference })}</Notice>
      )}
      {!isSuggestion && (
        <Button variant="quiet" label={t('adjust.reset')} onPress={() => setPlan(undefined)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kcal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  number: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 48, letterSpacing: -1 },
  unit: { fontFamily: fonts.regular, fontSize: 17, letterSpacing: 0 },
});
