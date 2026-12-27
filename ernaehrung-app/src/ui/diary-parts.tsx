import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { DayTotal, DiaryEntry, Meal } from '@/domain/diary';
import { MACROS, type DailyTarget } from '@/domain/energy';
import { formatKcal, formatNumber, t } from '@/i18n';

import { Body, Strong } from './components';
import { fonts, usePalette } from './theme';

const SIZE = 232;
const STROKE = 19;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** Der Tellerrand füllt sich mit dem, was gegessen wurde. Ist er voll, bleibt er einfach voll. */
export function DayPlate({ eaten, target }: { eaten: number; target?: number }) {
  const c = usePalette();
  const share = target ? Math.min(1, eaten / target) : 0;
  const left = target === undefined ? undefined : target - eaten;
  const value = left === undefined ? eaten : Math.abs(left);
  const caption = t(left === undefined ? 'diary.eaten' : left >= 0 ? 'diary.left' : 'diary.above');
  const detail = target === undefined ? undefined
    : t('diary.eatenOf', { eaten: formatKcal(eaten), target: formatKcal(target) });
  return (
    <View accessible role="img" style={styles.plate}
      accessibilityLabel={[`${formatKcal(value)} ${caption}`, detail].filter(Boolean).join('. ')}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill} aria-hidden>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill={c.surface} stroke={c.selected} strokeWidth={STROKE} />
        {share > 0 && (
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={c.primary} strokeWidth={STROKE}
            strokeDasharray={`${share * LENGTH} ${LENGTH}`} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
        )}
      </Svg>
      <Text style={[styles.hero, { color: c.ink }]} maxFontSizeMultiplier={1.2}>{formatKcal(value)}</Text>
      <Text style={[styles.caption, { color: c.ink }]} maxFontSizeMultiplier={1.2}>{caption}</Text>
      {detail && <Text style={[styles.detail, { color: c.muted }]} maxFontSizeMultiplier={1.2}>{detail}</Text>}
    </View>
  );
}

export function DayMacros({ total, target }: { total: DayTotal; target?: DailyTarget }) {
  const c = usePalette();
  return (
    <View style={styles.macros}>
      {MACROS.map((m) => {
        const grams = Math.round(total.grams[m]);
        const goal = target?.grams[m];
        const text = goal === undefined ? t('macro.value', { grams }) : t('diary.gramsOf', { grams, goal });
        return (
          <View key={m} accessible accessibilityLabel={`${t(`macro.${m}`)}: ${text}`} style={styles.macro}>
            <View style={styles.line}>
              <Text style={[styles.macroName, { color: c.ink }]}>{t(`macro.${m}`)}</Text>
              <Text style={[styles.macroValue, { color: c.muted }]}>{text}</Text>
            </View>
            {goal !== undefined && (
              <View style={[styles.track, { backgroundColor: c.track }]}>
                <View style={[styles.fill, { backgroundColor: c[m], width: `${Math.min(100, (grams / goal) * 100)}%` }]} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

export function MealSection({ meal, entries, kcal, onAdd, onOpen }: {
  meal: Meal; entries: DiaryEntry[]; kcal: number; onAdd: () => void; onOpen: (entry: DiaryEntry) => void;
}) {
  const c = usePalette();
  const name = t(`meal.${meal}`);
  return (
    <View style={[styles.meal, { backgroundColor: c.surface }]}>
      <View style={styles.mealHead}>
        <View style={styles.grow}>
          <Text role="heading" aria-level={2} style={[styles.mealName, { color: c.ink }]}>{name}</Text>
          <Body small>{entries.length ? t('diary.kcal', { kcal: formatKcal(kcal) }) : t('diary.mealEmpty')}</Body>
        </View>
        <Pressable role="button" accessibilityLabel={t('diary.add', { meal: name })} onPress={onAdd}
          style={({ pressed }) => [styles.add, { backgroundColor: c.primary }, pressed && styles.pressed]}>
          <Svg width={22} height={22} viewBox="0 0 22 22" aria-hidden>
            <Path d="M11 4 V18 M4 11 H18" stroke={c.onPrimary} strokeWidth={2.5} strokeLinecap="round" />
          </Svg>
        </Pressable>
      </View>
      {entries.map((entry) => {
        const label = entry.name || t('diary.quickEntry');
        const amount = entry.source && `${formatNumber(entry.source.amount)} ${entry.source.unit}`;
        const macros = MACROS.filter((m) => entry[m] !== undefined)
          .map((m) => `${t(`macro.${m}.short`)} ${t('macro.value', { grams: Math.round(entry[m]!) })}`)
          .join(', ');
        const details = [amount, macros].filter(Boolean).join(', ');
        return (
          <Pressable key={entry.id} role="button" onPress={() => onOpen(entry)}
            accessibilityLabel={t('diary.openEntry', { name: label, kcal: formatKcal(entry.kcal) })}
            style={({ pressed }) => [styles.entry, { borderTopColor: c.track }, pressed && styles.pressed]}>
            <View style={styles.grow}>
              <Strong>{label}</Strong>
              {details !== '' && <Body small>{details}</Body>}
            </View>
            <Text style={[styles.entryKcal, { color: c.ink }]}>{formatKcal(entry.kcal)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function DayArrow({ direction, label, onPress, disabled }: {
  direction: 'left' | 'right'; label: string; onPress: () => void; disabled?: boolean;
}) {
  const c = usePalette();
  return (
    <Pressable role="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} aria-disabled={disabled}
      style={styles.arrow}>
      <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
        <Path d={direction === 'left' ? 'M15 5 L8 12 L15 19' : 'M9 5 L16 12 L9 19'} fill="none"
          stroke={disabled ? c.track : c.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  pressed: { opacity: 0.7 },
  plate: { width: SIZE, height: SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  hero: { fontFamily: fonts.bold, fontSize: 52, lineHeight: 56, letterSpacing: -1.5 },
  caption: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 },
  detail: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  macros: { gap: 12 },
  macro: { gap: 5 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  macroName: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  macroValue: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  meal: { borderRadius: 14, paddingHorizontal: 16 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  mealName: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 26 },
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10, borderTopWidth: 1 },
  entryKcal: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, fontVariant: ['tabular-nums'] },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
