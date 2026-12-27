import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Food } from '@/domain/food';
import { formatKcal, formatNumber, t } from '@/i18n';

import { Body, Strong } from './components';
import { fonts, usePalette } from './theme';

export function FoodRow({ food, onOpen, quickAmount, onQuickAdd }: {
  food: Food; onOpen: () => void;
  /** Zuletzt verwendete Menge. Damit geht das Eintragen mit einem Tipp. */
  quickAmount?: number; onQuickAdd?: () => void;
}) {
  const c = usePalette();
  const energy = t('food.per100', { kcal: formatKcal(food.per100.kcal), unit: food.unit });
  const amount = quickAmount === undefined ? undefined : `${formatNumber(quickAmount)} ${food.unit}`;
  return (
    <View style={[styles.row, { borderBottomColor: c.track }]}>
      <Pressable role="button" onPress={onOpen} style={({ pressed }) => [styles.open, pressed && styles.pressed]}
        accessibilityLabel={[food.name, food.brand, energy].filter(Boolean).join(', ')}>
        <Strong>{food.name}</Strong>
        <Body small>{food.brand ? `${food.brand}, ${energy}` : energy}</Body>
      </Pressable>
      {amount && onQuickAdd && (
        <Pressable role="button" onPress={onQuickAdd} accessibilityLabel={t('food.quickAdd', { name: food.name, amount })}
          style={({ pressed }) => [styles.quick, { borderColor: c.primary, backgroundColor: c.surface }, pressed && styles.pressed]}>
          <Text style={[styles.quickText, { color: c.primary }]}>{`+ ${amount}`}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function FavoriteButton({ active, onPress }: { active: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Pressable role="switch" aria-checked={active} accessibilityLabel={t('food.favorite')} onPress={onPress} style={styles.icon}>
      <Svg width={28} height={28} viewBox="0 0 28 28" aria-hidden>
        <Path d="M14 23.5 C5 17.5 3.5 13 4.5 9.5 C5.8 5.2 11.5 4.6 14 9 C16.5 4.6 22.2 5.2 23.5 9.5 C24.5 13 23 17.5 14 23.5 Z"
          fill={active ? c.primary : 'none'} stroke={c.primary} strokeWidth={2.2} strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

export function TextLink({ label, url }: { label: string; url: string }) {
  const c = usePalette();
  return (
    <Pressable role="link" onPress={() => void Linking.openURL(url).catch(() => undefined)} style={styles.link}>
      <Text style={[styles.linkText, { color: c.muted }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  open: { flex: 1, paddingVertical: 12, minHeight: 60, justifyContent: 'center' },
  quick: { minHeight: 48, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, justifyContent: 'center' },
  quickText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, textDecorationLine: 'underline' },
});
