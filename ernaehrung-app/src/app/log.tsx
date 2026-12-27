import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { isDay, type Day } from '@/domain/day';
import { ENTRY_LIMITS, MEALS, parseGrams, parseKcal, type DiaryEntry, type EntryInput, type Meal } from '@/domain/diary';
import { MACROS, type Macro } from '@/domain/energy';
import { firstOpenStep } from '@/domain/profile';
import { formatDay, formatNumber, t } from '@/i18n';
import { useDiary } from '@/state/diary-context';
import { useProfile } from '@/state/profile-context';
import { useToday } from '@/state/use-today';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Choices, Notice, NumberField, Screen, Strong, TextField, Title } from '@/ui/components';
import { usePalette } from '@/ui/theme';

/** Eintragen oder ändern: /log?day=2026-12-27&meal=lunch oder /log?day=2026-12-27&id=… */
export default function Log() {
  const { day, meal, id } = useLocalSearchParams<{ day?: string; meal?: string; id?: string }>();
  const { profile } = useProfile();
  const { days, load } = useDiary();
  const c = usePalette();
  const valid = isDay(day);
  const state = valid ? days[day] : undefined;

  useEffect(() => {
    if (valid && !state) void load(day);
  }, [valid, state, day, load]);

  if (!profile.completedAt || firstOpenStep(profile)) return <Redirect href="/" />;
  if (!valid || state?.status === 'error') return <Redirect href="/home" />;
  if (!state) {
    return (
      <Screen>
        <ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('diary.loading')} />
      </Screen>
    );
  }
  return (
    <EntryForm day={day} entry={state.entries.find((e) => e.id === id)}
      meal={MEALS.includes(meal as Meal) ? (meal as Meal) : 'snack'} />
  );
}

const gramsText = (value?: number) => (value === undefined ? '' : formatNumber(value));

function EntryForm({ day, meal: initialMeal, entry: current }: { day: Day; meal: Meal; entry?: DiaryEntry }) {
  const { save, remove } = useDiary();
  const today = useToday();
  // Festhalten: Nach dem Löschen ist der Eintrag weg, während der Screen noch kurz sichtbar ist.
  const [entry] = useState(current);
  const [meal, setMeal] = useState(entry?.meal ?? initialMeal);
  const [name, setName] = useState(entry?.name ?? '');
  const [kcal, setKcal] = useState(entry ? String(Math.round(entry.kcal)) : '');
  const [grams, setGrams] = useState<Record<Macro, string>>({
    carbs: gramsText(entry?.carbs), protein: gramsText(entry?.protein), fat: gramsText(entry?.fat),
  });
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  const leave = () => router.dismissTo('/home');
  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    setMessage(undefined);
    try {
      await action();
      leave();
    } catch {
      setMessage(failure);
      setBusy(false);
    }
  };

  const submit = () => {
    if (busy) return;
    const energy = parseKcal(kcal);
    if (energy === undefined) return setMessage(t('log.kcal.invalid', { max: ENTRY_LIMITS.kcal }));
    const input: EntryInput = { meal, name: name.trim(), kcal: energy };
    for (const m of MACROS) {
      const value = parseGrams(grams[m]);
      if (value === 'invalid') {
        return setMessage(t('log.grams.invalid', { field: t(`macro.${m}`), max: ENTRY_LIMITS.grams }));
      }
      if (value !== undefined) input[m] = value;
    }
    void run(() => save(day, input, entry?.id), t('error.save'));
  };

  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    setMessage(undefined);
    set(value);
  };

  return (
    <Screen header={<BackButton fallback="/home" />} footer={
      <>
        {message && <Notice announce>{message}</Notice>}
        <Button label={t('log.save')} busy={busy} onPress={submit} />
      </>
    }>
      <View>
        <Title>{t(entry ? 'log.title.edit' : 'log.title.new')}</Title>
        <Body>{formatDay(day, today)}</Body>
      </View>
      <Choices compact label={t('log.meal')} value={meal} onChange={edit(setMeal)}
        options={MEALS.map((m) => ({ value: m, label: t(`meal.${m}`) }))} />
      <NumberField autoFocus={!entry} label={t('log.kcal')} unit="kcal" value={kcal} onChange={edit(setKcal)}
        onSubmit={submit} />
      <TextField label={t('log.name')} hint={t('log.name.hint')} value={name} onChange={edit(setName)}
        maxLength={ENTRY_LIMITS.name} onSubmit={submit} />
      <View style={styles.group}>
        <Strong>{t('log.macros')}</Strong>
        <View style={styles.macros}>
          {MACROS.map((m) => (
            <View key={m} style={styles.macro}>
              <NumberField compact decimal label={t(`macro.${m}`)} unit="g" value={grams[m]} onSubmit={submit}
                onChange={edit((text: string) => setGrams((old) => ({ ...old, [m]: text })))} />
            </View>
          ))}
        </View>
      </View>
      {entry && (
        <Button variant="quiet" label={t('log.delete')} busy={busy}
          onPress={() => void run(() => remove(day, entry), t('error.delete'))} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  macro: { flexGrow: 1, flexBasis: 96 },
});
