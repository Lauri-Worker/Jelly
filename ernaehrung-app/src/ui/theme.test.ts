import { palettes, type Palette } from './theme';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const text: [keyof Palette, keyof Palette][] = [
  ['ink', 'background'], ['ink', 'surface'], ['ink', 'selected'], ['muted', 'background'],
  ['muted', 'surface'], ['muted', 'selected'], ['primary', 'background'], ['primary', 'surface'],
  ['onPrimary', 'primary'], ['onNotice', 'notice'],
];
const controls: [keyof Palette, keyof Palette][] = [
  ['outline', 'surface'], ['outline', 'background'], ['primary', 'track'],
  ['carbs', 'background'], ['protein', 'background'], ['fat', 'background'],
];

describe.each(Object.entries(palettes))('Kontraste nach WCAG AA: %s', (_name, p) => {
  test.each(text)('Text %s auf %s mindestens 4,5:1', (a, b) => {
    expect(contrast(p[a], p[b])).toBeGreaterThanOrEqual(4.5);
  });
  test.each(controls)('Bedienelement %s auf %s mindestens 3:1', (a, b) => {
    expect(contrast(p[a], p[b])).toBeGreaterThanOrEqual(3);
  });
});
