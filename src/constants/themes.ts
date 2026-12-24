export interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  card: string;
  cardBackground: string;
  cardBorder: string;
  text: string;
  subText: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  info: string;
}

export interface ThemeOption {
  id: string;
  name: string;
  /** Dark body */
  colors: ThemeColors;
  /** Light body */
  lightColors: ThemeColors;
}

const lightBase = {
  background: '#F3F1EB',
  card: '#FBFAF7',
  cardBackground: '#FBFAF7',
  cardBorder: '#D8D3C8',
  text: '#141518',
  subText: '#5E606A',
  border: '#D8D3C8',
  success: '#2A7350',
  warning: '#A86E00',
  error: '#B93A2B',
  info: '#2F6796',
};

const darkBase = {
  background: '#0F1015',
  card: '#1A1C23',
  cardBackground: '#1A1C23',
  cardBorder: '#2F323D',
  text: '#F3F1EB',
  subText: '#A3A7B3',
  border: '#2F323D',
  success: '#5CB88A',
  warning: '#E0A83C',
  error: '#EF7565',
  info: '#74A9D8',
};

/** A theme is the colour of the pressed switch. The body only changes between light and dark. */
const switchColor = (id: string, name: string, color: string): ThemeOption => ({
  id,
  name,
  colors: { ...darkBase, primary: color, secondary: color },
  lightColors: { ...lightBase, primary: color, secondary: color },
});

export const THEMES: ThemeOption[] = [
  switchColor('default', 'Orange', '#D64000'),
  switchColor('yellow', 'Mustard', '#9A6400'),
  switchColor('green', 'Green', '#1F7F52'),
  switchColor('blue', 'Blue', '#2468C0'),
  switchColor('grey', 'Grey', '#6A6862'),
];

/** Themes of earlier versions, still present in saved settings and backup files. */
const LEGACY_THEMES: Record<string, string> = {
  gold: 'yellow',
  amber: 'yellow',
  universe: 'yellow',
  ottoman: 'yellow',
  exquisite: 'yellow',
  matrix: 'green',
  forest: 'green',
  enchanted: 'green',
  emerald: 'green',
  zenith: 'green',
  dna: 'green',
  scorpion: 'green',
  ocean: 'blue',
  nova: 'blue',
  atlantis: 'blue',
  ice: 'blue',
  peacock: 'blue',
  cosmos: 'blue',
  void: 'grey',
  phantom: 'grey',
};

export const resolveThemeId = (id: string | null | undefined): string => {
  if (THEMES.some((theme) => theme.id === id)) return id as string;
  return (id && LEGACY_THEMES[id]) || THEMES[0].id;
};

export const getThemeById = (id: string | null | undefined): ThemeOption => {
  const themeId = resolveThemeId(id);
  return THEMES.find((theme) => theme.id === themeId) as ThemeOption;
};

export const getThemeColors = (id: string | null | undefined, isDark: boolean): ThemeColors => {
  const theme = getThemeById(id);
  return isDark ? theme.colors : theme.lightColors;
};
