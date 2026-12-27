import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t } from '@/i18n';

import { fonts, usePalette } from './theme';

const RADIUS = 14;

/** Grundgerüst: scrollbarer Inhalt, Aktionen bleiben unten erreichbar. */
export function Screen({ children, footer, header }: {
  children: ReactNode; footer?: ReactNode; header?: ReactNode;
}) {
  const c = usePalette();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {header && <View style={[styles.column, styles.header]}>{header}</View>}
        <ScrollView style={styles.flex} contentContainerStyle={[styles.column, styles.content]}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer && <View style={[styles.column, styles.footer]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: string }) {
  const c = usePalette();
  return <Text role="heading" aria-level={1} style={[styles.title, { color: c.ink }]}>{children}</Text>;
}

export function Body({ children, small }: { children: string; small?: boolean }) {
  const c = usePalette();
  return <Text style={[small ? styles.small : styles.body, { color: c.muted }]}>{children}</Text>;
}

export function Strong({ children }: { children: string }) {
  const c = usePalette();
  return <Text style={[styles.strong, { color: c.ink }]}>{children}</Text>;
}

/** Freundlicher Hinweis. Bewusst nie rot. */
export function Notice({ children, announce = false }: { children: string; announce?: boolean }) {
  const c = usePalette();
  useEffect(() => {
    // Android und Web lesen die Live-Region selbst vor, iOS braucht den Aufruf.
    if (announce && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(children);
  }, [announce, children]);
  return (
    <View role={announce ? 'alert' : undefined} accessibilityLiveRegion={announce ? 'polite' : 'none'}
      style={[styles.notice, { backgroundColor: c.notice }]}>
      <Text style={[styles.small, { color: c.onNotice }]}>{children}</Text>
    </View>
  );
}

export function Button({ label, onPress, variant = 'primary', busy = false, accessibilityLabel }: {
  label: string; onPress: () => void; variant?: 'primary' | 'quiet'; busy?: boolean;
  accessibilityLabel?: string;
}) {
  const c = usePalette();
  const primary = variant === 'primary';
  return (
    <Pressable role="button" onPress={onPress} disabled={busy} aria-busy={busy} aria-disabled={busy}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button, primary && { backgroundColor: c.primary }, pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? c.onPrimary : c.primary} />
      ) : (
        <Text style={[styles.buttonText, { color: primary ? c.onPrimary : c.primary }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Progress({ current, total }: { current: number; total: number }) {
  const c = usePalette();
  const label = t('common.progress', { current, total });
  return (
    <View style={styles.progress} role="progressbar" accessible accessibilityLabel={label}
      aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} aria-valuetext={label}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: i < current ? c.primary : c.track }]} />
      ))}
    </View>
  );
}

// react-native-web löst Pressable mit der Leertaste nur bei Buttons aus.
const spaceKey = (action: () => void) =>
  Platform.OS === 'web'
    ? {
        onKeyDown: (e: { key?: string; preventDefault: () => void }) => {
          if (e.key === ' ') {
            e.preventDefault();
            action();
          }
        },
      }
    : {};

type Option<T extends string> = { value: T; label: string; hint?: string; disabled?: boolean };

export function Choices<T extends string>({ label, options, value, onChange, compact }: {
  label: string; options: Option<T>[]; value?: T; onChange: (value: T) => void;
  /** Kurze Optionen nebeneinander, ohne Punkt. */
  compact?: boolean;
}) {
  const c = usePalette();
  return (
    <View role="radiogroup" accessibilityLabel={label} style={compact ? styles.chips : styles.group}>
      {options.map((o) => {
        const checked = o.value === value;
        const select = () => !o.disabled && onChange(o.value);
        return (
          <Pressable key={o.value} role="radio" aria-checked={checked} aria-disabled={o.disabled}
            disabled={o.disabled} onPress={select} {...spaceKey(select)}
            accessibilityLabel={o.hint ? `${o.label}. ${o.hint}` : o.label}
            style={({ pressed }) => [
              compact ? styles.chip : styles.option,
              { backgroundColor: checked ? c.selected : c.surface, borderColor: checked ? c.primary : c.outline },
              o.disabled && { backgroundColor: 'transparent', borderStyle: 'dashed' },
              pressed && styles.pressed,
            ]}>
            {!compact && (
              <View style={[styles.radio, { borderColor: checked ? c.primary : c.outline }]}>
                {checked && <View style={[styles.dot, { backgroundColor: c.primary }]} />}
              </View>
            )}
            <View style={!compact && styles.flex}>
              <Text style={[styles.strong, { color: o.disabled ? c.muted : c.ink }]}>{o.label}</Text>
              {o.hint && <Text style={[styles.small, { color: c.muted }]}>{o.hint}</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void;
}) {
  const c = usePalette();
  const toggle = () => onChange(!checked);
  return (
    <Pressable role="checkbox" aria-checked={checked} accessibilityLabel={label} onPress={toggle}
      {...spaceKey(toggle)}
      style={[styles.option, { backgroundColor: checked ? c.selected : c.surface, borderColor: checked ? c.primary : c.outline }]}>
      <View style={[styles.box, { borderColor: checked ? c.primary : c.outline }, checked && { backgroundColor: c.primary }]}>
        {checked && <View style={[styles.tick, { borderColor: c.onPrimary }]} />}
      </View>
      <Text style={[styles.flex, styles.body, { color: c.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function NumberField({ label, unit, value, onChange, decimal = false, autoFocus, onSubmit, hint, compact, selectOnFocus }: {
  label: string; unit: string; value: string; onChange: (text: string) => void; decimal?: boolean;
  autoFocus?: boolean; onSubmit?: () => void; hint?: string; compact?: boolean;
  selectOnFocus?: boolean;
}) {
  const c = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {compact ? <Body small>{label}</Body> : <Strong>{label}</Strong>}
      <View style={[styles.inputRow, { backgroundColor: c.surface, borderColor: focused ? c.primary : c.outline },
        focused && [styles.focused, { outlineColor: c.primary }]]}>
        <TextInput value={value} onChangeText={onChange} autoFocus={autoFocus} onSubmitEditing={onSubmit}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'} inputMode={decimal ? 'decimal' : 'numeric'}
          selectTextOnFocus={selectOnFocus} maxLength={6} autoComplete="off" returnKeyType="done" accessibilityLabel={`${label}, ${unit}`}
          accessibilityHint={hint} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[styles.input, compact && styles.inputCompact, { color: c.ink }]} />
        <Text aria-hidden style={[styles.body, { color: c.muted }]}>{unit}</Text>
      </View>
      {hint && <Body small>{hint}</Body>}
    </View>
  );
}

export function TextField({ label, hint, value, onChange, maxLength, onSubmit, autoFocus, search }: {
  label: string; hint?: string; value: string; onChange: (text: string) => void; maxLength: number;
  onSubmit?: () => void; autoFocus?: boolean; search?: boolean;
}) {
  const c = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Strong>{label}</Strong>
      <View style={[styles.inputRow, { backgroundColor: c.surface, borderColor: focused ? c.primary : c.outline },
        focused && [styles.focused, { outlineColor: c.primary }]]}>
        <TextInput value={value} onChangeText={onChange} maxLength={maxLength} onSubmitEditing={onSubmit}
          autoComplete="off" returnKeyType={search ? 'search' : 'done'} autoFocus={autoFocus}
          inputMode={search ? 'search' : 'text'} accessibilityLabel={label} accessibilityHint={hint}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[styles.input, styles.inputText, { color: c.ink }]} />
      </View>
      {hint && <Body small>{hint}</Body>}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24 },
  header: { paddingTop: 12, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60 },
  content: { flexGrow: 1, paddingTop: 20, paddingBottom: 24, gap: 20 },
  footer: { paddingTop: 12, paddingBottom: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25 },
  small: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24 },
  notice: { borderRadius: RADIUS, padding: 16 },
  button: { minHeight: 52, borderRadius: RADIUS, paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  pressed: { opacity: 0.75 },
  progress: { flex: 1, flexDirection: 'row', gap: 5 },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  group: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 48, justifyContent: 'center', borderWidth: 1.5, borderRadius: RADIUS, paddingHorizontal: 10, paddingVertical: 10, flexGrow: 1, alignItems: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, borderWidth: 1.5, borderRadius: RADIUS, paddingHorizontal: 16, paddingVertical: 14 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 7, height: 13, borderRightWidth: 2.5, borderBottomWidth: 2.5, transform: [{ translateY: -2 }, { rotate: '45deg' }] },
  field: { gap: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: RADIUS, paddingHorizontal: 16 },
  inputCompact: { minHeight: 52, fontSize: 19 },
  inputText: { minHeight: 56, fontSize: 18, fontFamily: fonts.regular },
  focused: { outlineStyle: 'solid', outlineWidth: 2 },
  input: { flex: 1, minWidth: 0, minHeight: 64, fontFamily: fonts.bold, fontSize: 28, fontVariant: ['tabular-nums'], ...Platform.select({ web: { outlineStyle: 'none' } as object }) },
});
