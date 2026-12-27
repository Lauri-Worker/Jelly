import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { MACROS, dailyTarget, type CompleteProfile, type DailyTarget } from '@/domain/energy';
import { LIMITS } from '@/domain/limits';
import { firstOpenStep } from '@/domain/profile';
import { formatKcal, formatNumber, t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { Body, Button, Notice, Screen, Strong, Title } from '@/ui/components';
import { Logo } from '@/ui/logo';
import { KcalPlate, MacroBar, MacroRow, SectionTitle } from '@/ui/target-parts';
import { fonts, usePalette } from '@/ui/theme';

export default function Home() {
  const { profile } = useProfile();
  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;

  // firstOpenStep hat geprüft, dass alle Angaben vorhanden sind.
  const complete = profile as CompleteProfile;
  const target = dailyTarget(complete);
  const header = (
    <>
      <Logo size={36} />
      <View style={styles.grow}><Strong>{t('app.name')}</Strong></View>
      <Button variant="quiet" label={t('home.profile')} onPress={() => router.push('/onboarding/summary')} />
    </>
  );

  if (!target) {
    return (
      <Screen header={header}>
        <Title>{t('home.noTarget.title')}</Title>
        <Body>{t('home.noTarget.text')}</Body>
        <Body small>{t('app.disclaimer')}</Body>
      </Screen>
    );
  }

  return (
    <Screen header={header} footer={<Button label={t('home.adjust')} onPress={() => router.push('/target')} />}>
      <Title>{t('home.title')}</Title>
      <KcalPlate kcal={target.kcal} />
      <Body small>{t('home.estimate')}</Body>
      {target.raisedToFloor && (
        <Notice>{t('note.floor', { min: formatKcal(LIMITS.minDailyKcal[complete.formulaSex]) })}</Notice>
      )}
      {target.outsideFormulaAge && <Notice>{t('note.age')}</Notice>}

      <SectionTitle>{t('macro.title')}</SectionTitle>
      <MacroBar target={target} />
      {MACROS.map((m) => <MacroRow key={m} macro={m} target={target} hint />)}
      {target.grams.protein < target.proteinReference && (
        <Notice>{t('note.protein', { grams: target.proteinReference })}</Notice>
      )}

      <SectionTitle>{t('home.how')}</SectionTitle>
      <Calculation profile={complete} target={target} />
      <Body small>{t('home.formula')}</Body>
      <Body small>{t('app.disclaimer')}</Body>
    </Screen>
  );
}

function Calculation({ profile, target }: { profile: CompleteProfile; target: DailyTarget }) {
  const c = usePalette();
  const signed = (kcal: number) => `${kcal < 0 ? '−' : '+'} ${formatKcal(Math.abs(kcal))}`;
  const rows: { label: string; hint?: string; value: string; total?: boolean }[] = [
    { label: t('home.how.bmr'), hint: t('home.how.bmr.hint'), value: formatKcal(target.basal) },
    {
      label: t('home.how.activity'),
      hint: t('home.how.activity.hint', {
        activity: t(`activity.${profile.activity}`), factor: formatNumber(target.factor),
      }),
      value: signed(target.expenditure - target.basal),
    },
    { label: t('home.how.expenditure'), value: formatKcal(target.expenditure), total: true },
    ...(target.offsetKcal
      ? [
          { label: t(`home.how.${profile.goal}`), value: signed(target.offsetKcal) },
          { label: t('home.how.target'), value: formatKcal(target.kcal), total: true },
        ]
      : []),
  ];
  return (
    <View>
      {rows.map((row) => (
        <View key={row.label} accessible accessibilityLabel={`${row.label}: ${row.value} kcal. ${row.hint ?? ''}`}
          style={[styles.row, row.total && { borderTopWidth: 1.5, borderTopColor: c.outline }]}>
          <View style={styles.grow}>
            {row.total ? <Strong>{row.label}</Strong> : <Body>{row.label}</Body>}
            {row.hint && <Body small>{row.hint}</Body>}
          </View>
          <Text style={[styles.value, { color: c.ink, fontFamily: row.total ? fonts.bold : fonts.regular }]}>
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  value: { fontSize: 17, lineHeight: 25, fontVariant: ['tabular-nums'] },
});
