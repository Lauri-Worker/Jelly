import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { LookupError, fetchProduct, searchProducts, type LookupProblem } from '@/data/open-food-facts';
import type { Day } from '@/domain/day';
import type { Meal } from '@/domain/diary';
import {
  favorites, normalizeBarcode, ownFoods, recents, scaleNutrition, searchLibrary, type Food, type LibraryItem,
} from '@/domain/food';
import { formatDay, t } from '@/i18n';
import { useDiary } from '@/state/diary-context';
import { useFoods } from '@/state/food-context';
import { useToday } from '@/state/use-today';
import { BackButton } from '@/ui/back-button';
import { Body, Button, Notice, Screen, TextField, Title } from '@/ui/components';
import { DiaryGate } from '@/ui/diary-gate';
import { FoodRow, TextLink } from '@/ui/food-parts';
import { SectionTitle } from '@/ui/target-parts';
import { usePalette } from '@/ui/theme';

export default function Add() {
  return <DiaryGate>{({ day, meal }) => <Search day={day} meal={meal} />}</DiaryGate>;
}

type Online =
  | { state: 'idle' | 'loading' }
  | { state: 'done'; foods: Food[] }
  | { state: 'unknown'; barcode: string; name: string }
  | { state: 'failed'; problem: LookupProblem };

function Search({ day, meal }: { day: Day; meal: Meal }) {
  const c = usePalette();
  const today = useToday();
  const { save } = useDiary();
  const foods = useFoods();
  const [query, setQuery] = useState('');
  const [online, setOnline] = useState<Online>({ state: 'idle' });
  const [failed, setFailed] = useState(false);
  const running = useRef<AbortController | undefined>(undefined);
  const adding = useRef(false);

  const term = query.trim();
  const local = searchLibrary(foods.library, term);
  const localIds = new Set(local.map((i) => i.food.id));

  const change = (text: string) => {
    running.current?.abort();
    setQuery(text);
    setOnline({ state: 'idle' });
  };

  const open = (food: Food) => {
    foods.see([food]);
    router.push({ pathname: '/portion', params: { day, meal, food: food.id } });
  };

  const searchOnline = async () => {
    if (term.length < 2) return;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setOnline({ state: 'loading' });
    const barcode = normalizeBarcode(term);
    try {
      if (barcode) {
        const known = foods.findByBarcode(barcode);
        const product = known ? { name: known.name, food: known } : await fetchProduct(barcode, controller.signal);
        if (controller.signal.aborted) return;
        if (product?.food) {
          setOnline({ state: 'idle' });
          open(product.food);
        } else setOnline({ state: 'unknown', barcode, name: product?.name ?? '' });
      } else {
        const found = await searchProducts(term, controller.signal);
        if (controller.signal.aborted) return;
        foods.see(found);
        setOnline({ state: 'done', foods: found });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setOnline({ state: 'failed', problem: error instanceof LookupError ? error.problem : 'unreachable' });
    }
  };

  const quickAdd = async ({ food, lastAmount }: LibraryItem) => {
    if (adding.current || lastAmount === undefined) return;
    adding.current = true;
    setFailed(false);
    try {
      await save(day, {
        meal, name: food.name, ...scaleNutrition(food.per100, lastAmount),
        source: { foodId: food.id, amount: lastAmount, unit: food.unit, per100: food.per100 },
      });
      void foods.remember(food, lastAmount).catch(() => undefined);
      router.dismissTo('/home');
    } catch {
      adding.current = false;
      setFailed(true);
    }
  };

  const createOwn = (barcode = '', name = '') =>
    router.push({ pathname: '/own', params: { day, meal, barcode, name } });

  const list = (items: LibraryItem[]) => items.map((item) => (
    <FoodRow key={item.food.id} food={item.food} onOpen={() => open(item.food)} quickAmount={item.lastAmount}
      onQuickAdd={() => void quickAdd(item)} />
  ));
  const sections = [
    { title: t('add.favorites'), items: favorites(foods.library) },
    { title: t('add.recent'), items: recents(foods.library) },
    { title: t('add.own'), items: ownFoods(foods.library) },
  ].filter((s) => s.items.length > 0);
  const others = online.state === 'done' ? online.foods.filter((f) => !localIds.has(f.id)) : [];

  return (
    <Screen header={<BackButton fallback="/home" />}>
      <View>
        <Title>{t(`meal.${meal}`)}</Title>
        <Body>{formatDay(day, today)}</Body>
      </View>
      {failed && <Notice announce>{t('error.save')}</Notice>}
      <TextField autoFocus={sections.length === 0} label={t('add.search')} hint={t('add.search.hint')} value={query}
        onChange={change} maxLength={60} onSubmit={() => void searchOnline()} search />

      {term === '' ? (
        <>
          <View style={styles.actions}>
            <Button label={t('add.scan')} onPress={() => router.push({ pathname: '/scan', params: { day, meal } })} />
            <Button variant="quiet" label={t('add.quick')} onPress={() => router.push({ pathname: '/log', params: { day, meal } })} />
            <Button variant="quiet" label={t('add.createOwn')} onPress={() => createOwn()} />
          </View>
          {foods.status === 'error' && (
            <>
              <Notice>{t('add.library.error')}</Notice>
              <Button variant="quiet" label={t('add.library.reset')} onPress={() => void foods.reset().catch(() => setFailed(true))} />
            </>
          )}
          {sections.map((s) => (
            <View key={s.title}>
              <SectionTitle>{s.title}</SectionTitle>
              {list(s.items)}
            </View>
          ))}
          {sections.length === 0 && foods.status === 'ready' && <Body small>{t('add.empty')}</Body>}
        </>
      ) : (
        <>
          {local.length > 0 && (
            <View>
              <SectionTitle>{t('add.mine')}</SectionTitle>
              {list(local)}
            </View>
          )}
          {online.state === 'idle' && term.length >= 2 && (
            <View style={styles.actions}>
              <Button label={t('add.online')} onPress={() => void searchOnline()} />
              <Body small>{t('add.online.privacy')}</Body>
            </View>
          )}
          {online.state === 'loading' && (
            <ActivityIndicator size="large" color={c.primary} accessibilityLabel={t('add.online.loading')} />
          )}
          {online.state === 'failed' && (
            <>
              <Notice announce>{t(`add.online.${online.problem}`)}</Notice>
              <Button label={t('common.retry')} onPress={() => void searchOnline()} />
            </>
          )}
          {online.state === 'unknown' && (
            <>
              <Notice announce>{t(online.name ? 'add.barcode.incomplete' : 'add.barcode.unknown')}</Notice>
              <Button label={t('add.createOwn')} onPress={() => createOwn(online.barcode, online.name)} />
            </>
          )}
          {online.state === 'done' && (
            <View>
              <SectionTitle>{t('add.online.title')}</SectionTitle>
              {others.length === 0 && <Notice announce>{t('add.online.empty')}</Notice>}
              {others.map((food) => <FoodRow key={food.id} food={food} onOpen={() => open(food)} />)}
              <TextLink label={t('add.source')} url="https://world.openfoodfacts.org/terms-of-use" />
            </View>
          )}
          {online.state !== 'unknown' && (
            <Button variant="quiet" label={t('add.createOwn')} onPress={() => createOwn('', normalizeBarcode(term) ? '' : term)} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: 8 } });
