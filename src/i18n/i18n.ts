import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import en from './locales/en';
import tr from './locales/tr';

export const LANGUAGES = {
  EN: 'en',
  TR: 'tr',
};

/** The first language of the phone that the app speaks, otherwise English. */
export const deviceLanguage = (): string => {
  try {
    const supported = Object.values(LANGUAGES);
    const match = getLocales().find(({ languageCode }) => languageCode && supported.includes(languageCode));
    return match?.languageCode ?? LANGUAGES.EN;
  } catch (error) {
    console.error('Error detecting device language:', error);
    return LANGUAGES.EN;
  }
};

// The stored choice is applied by languageStore once it is loaded
i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    tr: { translation: tr },
  },
  lng: deviceLanguage(),
  fallbackLng: LANGUAGES.EN,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;
