import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { usePalette } from './theme';

const PEAS = [[92, 196], [110, 206], [101, 180], [120, 190], [128, 208], [112, 222], [137, 194]];
const CARROTS = [[196, 200, 20], [220, 172, 17], [178, 226, 15]];

/** Schmuckbild ohne eigene Aussage, deshalb für Screenreader ausgeblendet. */
export function PlateIllustration({ size }: { size: number }) {
  const c = usePalette();
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 300 300">
        <Circle cx={150} cy={150} r={146} fill={c.selected} />
        <Circle cx={150} cy={150} r={122} fill={c.surface} />
        <Circle cx={150} cy={150} r={94} fill="none" stroke={c.track} strokeWidth={2} />
        <G>
          <Path d="M88 158 C70 112 100 74 150 68 C154 118 130 152 88 158 Z" fill="#3E7B57" />
          <Path d="M92 154 L140 80 M106 132 L100 108 M118 114 L114 92 M108 130 L132 126 M120 111 L143 106"
            stroke="#A5D6B4" strokeWidth={2.5} strokeLinecap="round" fill="none" />
          <Path d="M122 160 C122 118 152 96 194 104 C188 146 162 168 122 160 Z" fill="#77A968" />
          <Path d="M127 157 L186 109 M146 142 L144 122 M160 131 L160 113 M147 141 L168 142"
            stroke="#DCEBCB" strokeWidth={2.5} strokeLinecap="round" fill="none" />
        </G>
        {PEAS.map(([x, y]) => (
          <G key={`${x}-${y}`}>
            <Circle cx={x} cy={y} r={10} fill="#8DBB4F" />
            <Circle cx={x - 3} cy={y - 3} r={2.5} fill="#D3E6A8" />
          </G>
        ))}
        {CARROTS.map(([x, y, r]) => (
          <G key={x}>
            <Circle cx={x} cy={y} r={r} fill="#E79A3C" />
            <Circle cx={x} cy={y} r={r * 0.55} fill="#F3BE73" />
          </G>
        ))}
        <G rotation={24} origin="214, 128">
          <Ellipse cx={214} cy={128} rx={21} ry={26} fill="#F8F3E4" stroke="#DDD3B4" strokeWidth={2} />
          <Circle cx={214} cy={133} r={11} fill="#F0C445" />
        </G>
      </Svg>
    </View>
  );
}
