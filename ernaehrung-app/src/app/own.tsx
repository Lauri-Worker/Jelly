import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Day } from '@/domain/day';
import { parseGrams, parseKcal, type Meal } from '@/domain/diary';
import { MACROS, type Macro } from '@/domain/energy';
import {
  FOOD_LIMITS, isOwn, isPlausiblePer100, normalizeBarcode, parseAmount, type Food, type Unit,
} from '@/domain/food';
import { formatNumber, t } from '@/i18n';
import { newId } from '@/state/new-id';
import { useFoods } from '@/state/food-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Choices, Notice, NumberField, Screen, Strong, TextField, Title } from '@/ui/components';
import { DiaryGate } from '@/ui/diary-gate';

export default function Own() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { status, find } = useFoods();
  return (
    <DiaryGate>
      {({ day, meal }) => {
        if (status === 'loading') return null;
        const food = id ? find(id) : undefined;
        if (id && (!food || !isOwn(food))) return <Redirect href="/home" />;
        return <Form day={day} meal={meal} food={food} />;
      }}
    </DiaryGate>
  );
}

const show = (value?: number) => (value === undefined ? '' : formatNumber(value));

function Form({ day, meal, food: current }: { day: Day; meal: Meal; food?: Food }) {
  const params = useLocalSearchParams<{ barcode?: string; name?: string }>();
  const { saveOwn, removeOwn } = useFoods();
  const [food] = useState(current);
  const [name, setName] = useState(food?.name ?? (params.name ?? '').slice(0, FOOD_LIMITS.name));
  const [unit, setUnit] = useState<Unit>(food?.unit ?? 'g');
  const [kcal, setKcal] = useState(show(food?.per100.kcal));
  const [grams, setGrams] = useState<Record<Macro, string>>({
    carbs: show(food?.per100.carbs), protein: show(food?.per100.protein), fat: show(food?.per100.fat),
  });
  const [portion, setPortion] = useState(show(food?.portions[0]?.amount));
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const barcode = food?.barcode ?? normalizeBarcode(params.barcode ?? '');

  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    setMessage(undefined);
    set(value);
  };

  const submit = async () => {
    if (busy) return;
    if (!name.trim()) return setMessage(t('own.name.missing'));
    const energy = parseKcal(kcal);
    if (energy === undefined || energy > FOOD_LIMITS.kcalPer100) {
      return setMessage(t('own.kcal.invalid', { max: FOOD_LIMITS.kcalPer100 }));
    }
    const per100: Food['per100'] = { kcal: energy };
    for (const m of MACROS) {
      const value = parseGrams(grams[m]);
      if (value === 'invalid') return setMessage(t('log.grams.invalid', { field: t(`macro.${m}`), max: 100 }));
      if (value !== undefined) per100[m] = value;
    }
    if (!isPlausiblePer100(per100)) return setMessage(t('own.sum.invalid', { unit }));
    const size = portion.trim() === '' ? undefined : parseAmount(portion);
    if (portion.trim() !== '' && size === undefined) {
      return setMessage(t('portion.invalid', { max: '5.000', unit }));
    }
    const next: Food = {
      id: food?.id ?? `own:${newId()}`, name: name.trim(), unit, per100, ...(barcode && { barcode }),
      portions: size === undefined ? [] : [{ label: 'serving', amount: size }],
    };
    setBusy(true);
    try {
      await saveOwn(next);
      if (food) router.back();
      else router.replace({ pathname: '/portion', params: { day, meal, food: next.id } });
    } catch {
      setMessage(t('error.save'));
      setBusy(false);
    }
  };

  const erase = async () => {
    if (!food) return;
    setBusy(true);
    try {
      await removeOwn(food.id);
      router.dismissTo('/home');
    } catch {
      setMessage(t('error.delete'));
      setBusy(false);
    }
  };

  return (
    <Screen header={<BackButton fallback="/home" />} footer={
      <>
        {message && <Notice announce>{message}</Notice>}
        <Button label={t('common.save')} busy={busy} onPress={() => void submit()} />
      </>
    }>
      <Title>{t(food ? 'own.edit' : 'own.title')}</Title>
      <TextField autoFocus={!food && !name} label={t('own.name')} value={name} onChange={edit(setName)}
        maxLength={FOOD_LIMITS.name} />
      {barcode && <Body small>{t('own.barcode', { barcode })}</Body>}
      <Choices compact label={t('own.unit')} value={unit} onChange={edit(setUnit)}
        options={[{ value: 'g', label: t('own.unit.g') }, { value: 'ml', label: t('own.unit.ml') }]} />
      <View style={styles.group}>
        <Strong>{t('own.per100', { unit })}</Strong>
        <Body small>{t('own.per100.hint')}</Body>
        <NumberField compact label={t('log.kcal')} unit="kcal" value={kcal} onChange={edit(setKcal)} />
        <View style={styles.macros}>
          {MACROS.map((m) => (
            <View key={m} style={styles.macro}>
              <NumberField compact decimal label={t(`macro.${m}`)} unit="g" value={grams[m]}
                onChange={edit((text: string) => setGrams((old) => ({ ...old, [m]: text })))} />
            </View>
          ))}
        </View>
      </View>
      <NumberField compact decimal label={t('own.portion')} unit={unit} value={portion} onChange={edit(setPortion)}
        onSubmit={() => void submit()} />
      {food && <Button variant="quiet" label={t('own.delete')} busy={busy} onPress={() => void erase()} />}
      {food && <Body small>{t('own.delete.hint')}</Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  macro: { flexGrow: 1, flexBasis: 96 },
});
