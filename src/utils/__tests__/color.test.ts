import { THEMES } from '../../constants/themes';
import { dayColors, mixColor } from '../color';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const over = (fill: string, base: string) => {
  const alpha = parseInt(fill.slice(7, 9), 16) / 255;
  return rgb(fill).map((c, i) => c * alpha + rgb(base)[i] * (1 - alpha));
};
const luminance = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('calendar day colours', () => {
  it('mixes hex colours and leaves other formats alone', () => {
    expect(mixColor('#000000', 'white', 1)).toBe('#ffffff');
    expect(mixColor('rgba(0,0,0,0.5)', 'white', 1)).toBe('rgba(0,0,0,0.5)');
  });

  it.each([
    ['light', false, '#F2F2F7', ['#34C759', '#FFCC00', '#007AFF']],
    ['dark', true, '#0F0F11', THEMES.flatMap(({ colors }) => [colors.success, colors.warning, colors.info])],
  ])('keeps the day number readable in %s mode', (_name, isDark, base, statusColors) => {
    for (const color of statusColors.filter((c) => /^#[0-9a-f]{6}$/i.test(c))) {
      for (const isComplete of [true, false]) {
        const day = dayColors(color, isDark, isComplete);
        expect(contrast(rgb(day.text), over(day.background, base))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
