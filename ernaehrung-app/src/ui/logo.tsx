import Svg, { Circle, Path } from 'react-native-svg';

import { t } from '@/i18n';

import { usePalette } from './theme';

/** Eigenes Zeichen: ein Teller von oben, dessen Rand sich zu einer Sichel öffnet, mit einem Blatt. */
export function Logo({ size = 48 }: { size?: number }) {
  const c = usePalette();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" role="img" accessibilityLabel={t('welcome.logo')}>
      <Circle cx={32} cy={32} r={30} fill={c.primary} />
      <Circle cx={36} cy={29} r={21} fill={c.onPrimary} />
      <Path d="M26 40 C23 26 32 17 48 18 C49 33 40 42 26 40 Z" fill={c.primary} />
      <Path d="M24.5 41.5 L41 25" stroke={c.onPrimary} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}
