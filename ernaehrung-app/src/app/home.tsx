import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { addDays, type Day } from '@/domain/day';
import { MEALS, sumEntries } from '@/domain/diary';
import { dailyTarget, type CompleteProfile } from '@/domain/energy';
import { firstOpenStep } from '@/domain/profile';
import { formatDay, t } from '@/i18n';
import { useDiary } from '@/state/diary-context';
import { useProfile } from '@/state/profile-context';
import { useToday } from '@/state/use-today';
import { Body, Button, Notice, Screen, Strong } from '@/ui/components';
import { DayArrow, DayMacros, DayPlate, MealSection } from '@/ui/diary-parts';
import { Logo } from '@/ui/logo';
import { fonts, usePalette } from '@/ui/theme';

export default function Home() {
  const { profile } = useProfile();
  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;
  return <Diary profile={profile as CompleteProfile} />;
}

function Diary({ profile }: { profile: CompleteProfile }) {
  const c = usePalette();
  const today = useToday();
  // undefined heißt „heute“ und wandert deshalb um Mitternacht mit.
  const [selected, setSelected] = useState<Day>();
  const day = selected ?? today;
  const show = (next: Day) => setSelected(next >= today ? undefined : next);

  return (
    <Screen header={
      <>
        <Logo size={36} />
        <View style={styles.grow} />
        <Button variant="quiet" label={t('home.goal')} onPress={() => router.push('/goal')} />
        <Button variant="quiet" label={t('home.profile')} onPress={() => router.push('/onboarding/summary')} />
      </>
    }>
      <View style={styles.days}>
        <DayArrow direction="left" label={t('diary.previousDay')} onPress={() => show(addDays(day, -1))} />
        <Text role="heading" aria-level={1} accessibilityLiveRegion="polite" style={[styles.day, { color: c.ink }]}>
          {formatDay(day, today)}
        </Text>
        <DayArrow direction="right" label={t('diary.nextDay')} disabled={day === today}
          onPress={() => show(addDays(day, 1))} />
      </View>
      <DayView key={day} day={day} profile={profile} />
    </Screen>
  );
}

function DayView({ day, profile }: { day: Day; profile: CompleteProfile }) {
  const c = usePalette();
  const { days, removed, load, undoRemove, resetDay } = useDiary();
  const [failed, setFailed] = useState(false);
  const state = days[day];

  useEffect(() => {
    void load(day);
  }, [day, load]);

  const attempt = (action: () => Promise<void>) => {
    setFailed(false);
    action().catch(() => setFailed(true));
  };

  if (!state) return <ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('diary.loading')} />;
  if (state.status === 'error') {
    return (
      <>
        <Strong>{t('diary.error.title')}</Strong>
        <Body>{t('diary.error.text')}</Body>
        {failed && <Notice announce>{t('error.delete')}</Notice>}
        <Button label={t('common.retry')} onPress={() => void load(day)} />
        <Button variant="quiet" label={t('diary.error.reset')} onPress={() => attempt(() => resetDay(day))} />
      </>
    );
  }

  const { entries } = state;
  const total = sumEntries(entries);
  const target = dailyTarget(profile);

  return (
    <>
      <DayPlate eaten={total.kcal} target={target?.kcal} />
      {target && total.kcal > target.kcal && <Body small>{t('diary.above.text')}</Body>}
      <DayMacros total={total} target={target} />
      {total.incomplete > 0 && (
        <Body small>
          {total.incomplete === 1 ? t('diary.incomplete.one') : t('diary.incomplete', { count: total.incomplete })}
        </Body>
      )}
      {removed?.day === day && (
        <View style={styles.undo}>
          <View style={styles.grow}><Notice announce>{t('diary.removed')}</Notice></View>
          <Button variant="quiet" label={t('diary.undo')} onPress={() => attempt(undoRemove)} />
        </View>
      )}
      {failed && <Notice announce>{t('error.save')}</Notice>}
      {MEALS.map((meal) => {
        const own = entries.filter((e) => e.meal === meal);
        return (
          <MealSection key={meal} meal={meal} entries={own} kcal={sumEntries(own).kcal}
            onAdd={() => router.push({ pathname: '/add', params: { day, meal } })}
            onOpen={(e) => router.push({ pathname: e.source ? '/portion' : '/log', params: { day, id: e.id } })} />
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  days: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -12 },
  day: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
