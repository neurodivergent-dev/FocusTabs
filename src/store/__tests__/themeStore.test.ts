import { THEMES, getThemeColors, resolveThemeId } from '../../constants/themes';
import { migrateThemeState, useThemeStore } from '../themeStore';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('themes', () => {
  it('maps themes of old backups and unknown ids to a switch colour', () => {
    expect(['matrix', 'gold', 'blue', 'custom-ai', undefined].map(resolveThemeId)).toEqual([
      'green', 'yellow', 'blue', 'default', 'default',
    ]);
    useThemeStore.getState().setThemeId('ocean');
    expect(useThemeStore.getState().themeId).toBe('blue');
  });

  it('migrates saved settings and keeps the other choices', () => {
    const migrated = migrateThemeState({
      themeId: 'neon', isDarkMode: true, themeMode: 'dark', ambientSound: 'rain',
      backgroundEffect: 'matrix', customThemes: [{ id: 'custom-ai' }], customBackgroundConfig: {},
    });
    expect(migrated).toEqual({
      themeId: 'default', isDarkMode: true, themeMode: 'dark', ambientSound: 'rain', colors: getThemeColors('default', true),
    });
  });

  it.each(THEMES.map((theme) => [theme.name, theme.colors.primary]))('%s carries readable white text', (_name, color) => {
    expect(contrast(color, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it.each([['light', false], ['dark', true]])('body text is readable in %s mode', (_name, isDark) => {
    const c = getThemeColors('default', isDark as boolean);
    for (const ink of [c.text, c.subText, c.success, c.error]) {
      expect(contrast(ink, c.background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
