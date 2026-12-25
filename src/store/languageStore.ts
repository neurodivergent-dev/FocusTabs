import { AppState } from 'react-native';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n, { deviceLanguage, LANGUAGES } from '../i18n/i18n';

export const SYSTEM_LANGUAGE = 'system';

interface LanguageState {
  /** What the user chose: a language, or 'system' to follow the phone. */
  choice: string;
  /** The language in use. */
  currentLanguage: string;
  setLanguage: (choice: string) => void;
  resetState: () => void;
}

const resolve = (choice?: string) => {
  const known = choice !== undefined && Object.values(LANGUAGES).includes(choice);
  return known ? { choice, currentLanguage: choice } : { choice: SYSTEM_LANGUAGE, currentLanguage: deviceLanguage() };
};

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      ...resolve(),
      setLanguage: (choice) => {
        const next = resolve(choice);
        i18n.changeLanguage(next.currentLanguage);
        set(next);
      },
      resetState: () => {
        const next = resolve();
        i18n.changeLanguage(next.currentLanguage);
        set(next);
      },
    }),
    {
      name: 'language-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ choice, currentLanguage }) => ({ choice, currentLanguage }),
      merge: (stored, state) => {
        const { choice, currentLanguage } = (stored ?? {}) as Partial<LanguageState>;
        // Versions before 1.1.1 stored only the language. One that differs from the phone's was chosen by hand.
        const old = currentLanguage === deviceLanguage() ? undefined : currentLanguage;
        return { ...state, ...resolve(choice ?? old) };
      },
      onRehydrateStorage: () => (state) => {
        if (state) i18n.changeLanguage(state.currentLanguage);
      },
    }
  )
);

// The phone's language can change while the app is in the background
AppState.addEventListener('change', (status) => {
  const { choice, currentLanguage, setLanguage } = useLanguageStore.getState();
  if (status === 'active' && choice === SYSTEM_LANGUAGE && currentLanguage !== deviceLanguage()) setLanguage(choice);
});
