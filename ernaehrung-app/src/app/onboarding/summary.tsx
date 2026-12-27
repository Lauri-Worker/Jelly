import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { firstOpenStep, type Step } from '@/domain/profile';
import { formatNumber, t } from '@/i18n';
import { useProfile } from '@/state/profile-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Notice, Screen, Strong, Title } from '@/ui/components';
import { DeleteProfile } from '@/ui/delete-profile';
import { usePalette } from '@/ui/theme';

export default function Summary() {
  const { profile: p, update } = useProfile();
  const c = usePalette();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const open = firstOpenStep(p);
  if (open === 'consent') return <Redirect href="/" />;
  if (open) return <Redirect href={`/onboarding/${open}`} />;

  const goal = t(`goal.${p.goal!}`);
  const rows: { step: Step; field: string; value: string }[] = [
    { step: 'age', field: t('summary.age'), value: t('summary.age.value', { age: p.age! }) },
    { step: 'sex', field: t('summary.sex'), value: t(`sex.${p.formulaSex!}`) },
    { step: 'situation', field: t('summary.situation'), value: t(`situation.${p.situation!}`) },
    {
      step: 'body', field: t('summary.body'),
      value: t('summary.body.value', { height: formatNumber(p.heightCm!), weight: formatNumber(p.weightKg!) }),
    },
    { step: 'activity', field: t('summary.activity'), value: t(`activity.${p.activity!}`) },
    {
      step: 'goal', field: t('summary.goal'),
      value: p.targetWeightKg === undefined
        ? goal
        : t('summary.goal.value', { goal, target: formatNumber(p.targetWeightKg) }),
    },
  ];

  const finish = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await update({ completedAt: p.completedAt ?? new Date().toISOString() });
      if (router.canDismiss()) router.dismissAll();
      router.replace('/home');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<BackButton fallback={p.completedAt ? '/home' : '/onboarding/goal'} />} footer={
      <>
        {failed && <Notice announce>{t('error.save')}</Notice>}
        <Button label={t(p.completedAt ? 'summary.done' : 'summary.finish')} busy={busy} onPress={() => void finish()} />
      </>
    }>
      <Title>{t('summary.title')}</Title>
      <Body>{t('summary.text')}</Body>
      <View>
        {rows.map((row) => (
          <View key={row.step} style={[styles.row, { borderBottomColor: c.track }]}>
            <View style={styles.text}>
              <Body small>{row.field}</Body>
              <Strong>{row.value}</Strong>
            </View>
            <Button variant="quiet" label={t('common.edit')}
              accessibilityLabel={t('summary.editLabel', { field: row.field })}
              onPress={() => router.push(`/onboarding/${row.step}?edit=1`)} />
          </View>
        ))}
      </View>
      {p.completedAt && <DeleteProfile />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1 },
  text: { flex: 1 },
});
