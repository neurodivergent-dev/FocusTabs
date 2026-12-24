import { useThemeStore } from '../store/themeStore';

/** The look in use. ThemeProvider keeps it in step with the system when the mode is "system". */
export const useAppColorScheme = () => useThemeStore((state) => (state.isDarkMode ? 'dark' : 'light'));
