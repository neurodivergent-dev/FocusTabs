import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeColors, ThemeOption, getThemeById, getThemeColors, resolveThemeId } from '../constants/themes';

type ThemeMode = 'light' | 'dark' | 'system';
type AmbientSound = 'none' | 'river' | 'forest' | 'lofi' | 'rain' | 'zen';
type SoundType = 'complete' | 'delete' | 'undo' | 'click' | 'fanfare' | 'timer';

interface ThemeState {
  themeMode: ThemeMode;
  isDarkMode: boolean;
  themeId: string;
  colors: ThemeColors;
  soundsEnabled: boolean;
  ambientSound: AmbientSound;
  soundTrigger: { type: SoundType; timestamp: number } | null;
  isZenMode: boolean;

  setThemeMode: (mode: ThemeMode) => void;
  setIsDarkMode: (isDark: boolean) => void;
  toggleTheme: () => void;
  setThemeId: (id: string) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  setAmbientSound: (sound: AmbientSound) => void;
  triggerSound: (type: SoundType) => void;
  getActiveTheme: () => ThemeOption;
  setIsZenMode: (isZen: boolean) => void;
}

/** Version 0 stored one of 34 themes, its colours and a background effect. */
export const migrateThemeState = (persisted: unknown) => {
  const kept = { ...(persisted as Partial<ThemeState> | null) };
  for (const key of ['backgroundEffect', 'customBackgroundConfig', 'customThemes']) delete kept[key as keyof typeof kept];
  const themeId = resolveThemeId(kept.themeId);
  return { ...kept, themeId, colors: getThemeColors(themeId, Boolean(kept.isDarkMode)) };
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      themeMode: 'system',
      isDarkMode: false,
      themeId: 'default',
      colors: getThemeColors('default', false),
      soundsEnabled: true,
      ambientSound: 'none',
      soundTrigger: null,
      isZenMode: false,

      setIsZenMode: (isZen) => set({ isZenMode: isZen }),
      setThemeMode: (mode) => set({ themeMode: mode }),
      setIsDarkMode: (isDark) => set({ isDarkMode: isDark, colors: getThemeColors(get().themeId, isDark) }),
      toggleTheme: () => get().setIsDarkMode(!get().isDarkMode),
      setThemeId: (id) => {
        const themeId = resolveThemeId(id);
        set({ themeId, colors: getThemeColors(themeId, get().isDarkMode) });
      },
      setSoundsEnabled: (enabled) => set({ soundsEnabled: enabled }),
      setAmbientSound: (sound) => set({ ambientSound: sound }),
      triggerSound: (type) => set({ soundTrigger: { type, timestamp: Date.now() } }),
      getActiveTheme: () => getThemeById(get().themeId),
    }),
    {
      name: 'theme-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted) => migrateThemeState(persisted) as unknown as ThemeState,
    }
  )
);
