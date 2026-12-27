import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '@/i18n';

import { usePalette } from './theme';

export function BackButton({ fallback }: { fallback: Href }) {
  const c = usePalette();
  return (
    <Pressable role="button" accessibilityLabel={t('common.back')} style={styles.button}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}>
      <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
        <Path d="M15 5 L8 12 L15 19" fill="none" stroke={c.ink} strokeWidth={2.5}
          strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
});
