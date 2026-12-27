import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MACROS, type DailyTarget, type Macro } from '@/domain/energy';
import { formatKcal, t } from '@/i18n';

import { Body, Strong } from './components';
import { fonts, usePalette } from './theme';

export function SectionTitle({ children }: { children: string }) {
  const c = usePalette();
  return <Text role="heading" aria-level={2} style={[styles.section, { color: c.ink }]}>{children}</Text>;
}

/** Der Teller aus dem Logo trägt die eine wichtige Zahl. */
export function KcalPlate({ kcal }: { kcal: number }) {
  const c = usePalette();
  return (
    <View accessible role="img" accessibilityLabel={t('home.kcal.label', { kcal: formatKcal(kcal) })}
      style={[styles.rim, { backgroundColor: c.selected }]}>
      <View style={[styles.plate, { backgroundColor: c.surface }]}>
        <Text style={[styles.hero, { color: c.ink }]} maxFontSizeMultiplier={1.3}>{formatKcal(kcal)}</Text>
        <Text style={[styles.unit, { color: c.muted }]} maxFontSizeMultiplier={1.3}>{t('home.kcal')}</Text>
      </View>
    </View>
  );
}

/** Dünner Balken ohne eigene Zahlen: Die Liste darunter nennt alle Werte. */
export function MacroBar({ target }: { target: DailyTarget }) {
  const c = usePalette();
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.bar}>
      {MACROS.map((m) => <View key={m} style={{ flex: target.percents[m], backgroundColor: c[m] }} />)}
    </View>
  );
}

export function MacroRow({ macro, target, hint, children }: {
  macro: Macro; target: DailyTarget; hint?: boolean; children?: ReactNode;
}) {
  const c = usePalette();
  return (
    <View style={styles.macro}>
      <View style={[styles.swatch, { backgroundColor: c[macro] }]} />
      <View style={styles.macroName}>
        <Strong>{t(`macro.${macro}`)}</Strong>
        {hint && <Body small>{t(`macro.${macro}.hint`)}</Body>}
      </View>
      <View style={styles.figures}>
        <Text style={[styles.number, { color: c.ink }]}>{t('macro.value', { grams: target.grams[macro] })}</Text>
        <Body small>{t('macro.percent', { percent: target.percents[macro] })}</Body>
      </View>
      {children}
    </View>
  );
}

export function Stepper({ field, onLess, onMore, canLess, canMore }: {
  field: string; onLess: () => void; onMore: () => void; canLess: boolean; canMore: boolean;
}) {
  return (
    <View style={styles.stepper}>
      <StepButton sign="−" label={t('adjust.less', { field })} onPress={onLess} enabled={canLess} />
      <StepButton sign="+" label={t('adjust.more', { field })} onPress={onMore} enabled={canMore} />
    </View>
  );
}

function StepButton({ sign, label, onPress, enabled }: {
  sign: string; label: string; onPress: () => void; enabled: boolean;
}) {
  const c = usePalette();
  return (
    <Pressable role="button" accessibilityLabel={label} aria-disabled={!enabled} disabled={!enabled} onPress={onPress}
      style={({ pressed }) => [
        styles.step, { borderColor: enabled ? c.primary : c.track, backgroundColor: enabled ? c.surface : 'transparent' },
        pressed && { backgroundColor: c.selected },
      ]}>
      <Text style={[styles.sign, { color: enabled ? c.primary : c.outline }]} maxFontSizeMultiplier={1.3}>{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  macroName: { flex: 1, minWidth: 120 },
  section: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, marginTop: 12 },
  rim: { width: 232, height: 232, borderRadius: 116, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  plate: { width: 194, height: 194, borderRadius: 97, alignItems: 'center', justifyContent: 'center' },
  hero: { fontFamily: fonts.bold, fontSize: 52, lineHeight: 58, letterSpacing: -1.5 },
  unit: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  bar: { flexDirection: 'row', gap: 2, height: 12, borderRadius: 4, overflow: 'hidden' },
  macro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  figures: { alignItems: 'flex-end', minWidth: 56 },
  number: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  step: { width: 48, height: 48, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sign: { fontFamily: fonts.medium, fontSize: 24, lineHeight: 28 },
});
