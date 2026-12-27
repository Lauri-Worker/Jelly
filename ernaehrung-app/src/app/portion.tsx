import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { productPage } from '@/data/open-food-facts';
import type { Day } from '@/domain/day';
import { MEALS, type DiaryEntry, type Meal } from '@/domain/diary';
import { MACROS } from '@/domain/energy';
import { FOOD_LIMITS, isOwn, parseAmount, scaleNutrition, type Food } from '@/domain/food';
import { formatKcal, formatNumber, t } from '@/i18n';
import { useDiary } from '@/state/diary-context';
import { useFoods } from '@/state/food-context';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Choices, Notice, NumberField, Screen, Strong, Title } from '@/ui/components';
import { DiaryGate } from '@/ui/diary-gate';
import { FavoriteButton, TextLink } from '@/ui/food-parts';
import { usePalette } from '@/ui/theme';

/** Menge wählen: /portion?day&meal&food=… für Neues, /portion?day&id=… für einen vorhandenen Eintrag. */
export default function Portion() {
  return <DiaryGate>{({ day, meal }) => <Load day={day} meal={meal} />}</DiaryGate>;
}

function Load({ day, meal }: { day: Day; meal: Meal }) {
  const { food: foodId, id } = useLocalSearchParams<{ food?: string; id?: string }>();
  const { days, load } = useDiary();
  const { find, library, status } = useFoods();
  const c = usePalette();
  const state = days[day];

  useEffect(() => {
    if (id && !state) void load(day);
  }, [id, state, day, load]);

  if (status === 'loading' || (id && !state)) {
    return <Screen><ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('diary.loading')} /></Screen>;
  }
  const entry = id && state?.status === 'ready' ? state.entries.find((e) => e.id === id) : undefined;
  if (entry?.source) {
    const { foodId: usedId, unit, per100, amount } = entry.source;
    const known = find(usedId);
    // Der Eintrag behält seine eigenen Werte, auch wenn das Lebensmittel später geändert wurde.
    const food: Food = { id: usedId, name: entry.name, portions: known?.portions ?? [], barcode: known?.barcode, unit, per100 };
    return <Form day={day} meal={entry.meal} food={food} amount={amount} entry={entry} />;
  }
  const food = foodId ? find(foodId) : undefined;
  if (!food) return <Redirect href="/home" />;
  return <Form day={day} meal={meal} food={food} amount={library[food.id]?.lastAmount ?? food.portions[0]?.amount ?? 100} />;
}

function Form({ day, meal: initialMeal, food: initialFood, amount: initialAmount, entry: current }: {
  day: Day; meal: Meal; food: Food; amount: number; entry?: DiaryEntry;
}) {
  const { save, remove } = useDiary();
  const { library, remember, setFavorite } = useFoods();
  // Festhalten, damit Speichern und Löschen den Screen nicht unter den Händen ändern.
  const [entry] = useState(current);
  const food = entry ? initialFood : library[initialFood.id]?.food ?? initialFood;
  const [meal, setMeal] = useState(initialMeal);
  const [text, setText] = useState(formatNumber(initialAmount));
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  const amount = parseAmount(text);
  const nutrition = amount === undefined ? undefined : scaleNutrition(food.per100, amount);
  const portions = [...food.portions, { label: '100', amount: 100 }]
    .filter((p, i, all) => all.findIndex((q) => q.amount === p.amount) === i);
  const inLibrary = library[food.id];

  const run = async (action: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(true);
    setMessage(undefined);
    try {
      await action();
      router.dismissTo('/home');
    } catch {
      setMessage(failure);
      setBusy(false);
    }
  };

  const submit = () => {
    if (amount === undefined || !nutrition) {
      return setMessage(t('portion.invalid', { max: formatKcal(FOOD_LIMITS.amount), unit: food.unit }));
    }
    void run(async () => {
      await save(day, {
        meal, name: food.name, ...nutrition,
        source: { foodId: food.id, amount, unit: food.unit, per100: food.per100 },
      }, entry?.id);
      // Nur eine Komfortfunktion: Der Eintrag steht schon im Tagebuch.
      if (!entry) void remember(food, amount).catch(() => undefined);
    }, t('error.save'));
  };

  const favorite = () => {
    setMessage(undefined);
    setFavorite(food, !inLibrary?.favorite).catch(() => setMessage(t('error.save')));
  };

  return (
    <Screen
      header={
        <>
          <BackButton fallback="/home" />
          <View style={styles.grow} />
          {(!entry || inLibrary) && <FavoriteButton active={!!inLibrary?.favorite} onPress={favorite} />}
        </>
      }
      footer={
        <>
          {message && <Notice announce>{message}</Notice>}
          <Button label={t(entry ? 'common.save' : 'log.save')} busy={busy} onPress={submit} />
        </>
      }>
      <View>
        <Title>{food.name}</Title>
        <Body>
          {[food.brand, t('food.per100', { kcal: formatKcal(food.per100.kcal), unit: food.unit })].filter(Boolean).join(', ')}
        </Body>
      </View>
      <NumberField autoFocus decimal selectOnFocus label={t('portion.amount')} unit={food.unit} value={text}
        onChange={(next) => { setMessage(undefined); setText(next); }} onSubmit={submit} />
      <Choices compact label={t('portion.sizes')} value={amount === undefined ? undefined : String(amount)}
        onChange={(value) => { setMessage(undefined); setText(formatNumber(Number(value))); }}
        options={portions.map((p) => {
          const size = `${formatNumber(p.amount)} ${food.unit}`;
          const label = p.label === '100' ? size : `${p.label === 'serving' ? t('portion.serving') : p.label}, ${size}`;
          return { value: String(p.amount), label };
        })} />
      <View accessibilityLiveRegion="polite" style={styles.result}>
        <Strong>{nutrition ? t('diary.kcal', { kcal: formatKcal(nutrition.kcal) }) : '–'}</Strong>
        <Body>
          {MACROS.map((m) => `${t(`macro.${m}`)} ${
            nutrition?.[m] === undefined ? t('portion.unknown') : t('macro.value', { grams: formatNumber(nutrition[m]) })}`).join(', ')}
        </Body>
      </View>
      <Choices compact label={t('log.meal')} value={meal} onChange={setMeal}
        options={MEALS.map((m) => ({ value: m, label: t(`meal.${m}`) }))} />
      {isOwn(food) && !entry && (
        <Button variant="quiet" label={t('own.edit')}
          onPress={() => router.push({ pathname: '/own', params: { day, meal, id: food.id } })} />
      )}
      {food.id.startsWith('off:') && food.barcode && (
        <TextLink label={t('portion.source')} url={productPage(food.barcode)} />
      )}
      {entry && (
        <Button variant="quiet" label={t('log.delete')} busy={busy}
          onPress={() => void run(() => remove(day, entry), t('error.delete'))} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ grow: { flex: 1 }, result: { gap: 2 } });
