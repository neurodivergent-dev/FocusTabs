import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from '../../i18n/i18n';
import { useLanguageStore } from '../languageStore';

const phone = (...codes: string[]) =>
  (getLocales as jest.Mock).mockReturnValue(codes.map((languageCode) => ({ languageCode })));
const load = async (state: object) => {
  await AsyncStorage.setItem('language-storage', JSON.stringify({ state, version: 0 }));
  await useLanguageStore.persist.rehydrate();
  const { choice, currentLanguage } = useLanguageStore.getState();
  return { choice, currentLanguage, shown: i18n.language };
};

describe('languageStore', () => {
  it('follows the phone until a language is chosen', () => {
    phone('tr');
    useLanguageStore.getState().setLanguage('system');
    expect(i18n.language).toBe('tr');
    useLanguageStore.getState().setLanguage('en');
    expect(i18n.language).toBe('en');
    expect(useLanguageStore.getState().choice).toBe('en');
  });

  it('goes back to the phone language on reset', () => {
    phone('tr');
    useLanguageStore.getState().setLanguage('en');
    useLanguageStore.getState().resetState();
    expect(useLanguageStore.getState()).toMatchObject({ choice: 'system', currentLanguage: 'tr' });
  });

  it('uses the first phone language it speaks, otherwise English', () => {
    phone('de', 'tr');
    useLanguageStore.getState().setLanguage('system');
    expect(i18n.language).toBe('tr');
    phone('de');
    useLanguageStore.getState().setLanguage('system');
    expect(i18n.language).toBe('en');
  });

  it('follows a phone whose language changed since the last start', async () => {
    phone('tr');
    expect(await load({ choice: 'system', currentLanguage: 'en' })).toEqual({ choice: 'system', currentLanguage: 'tr', shown: 'tr' });
  });

  it('keeps the language an older version stored', async () => {
    phone('tr');
    expect(await load({ currentLanguage: 'en' })).toEqual({ choice: 'en', currentLanguage: 'en', shown: 'en' });
    expect(await load({ currentLanguage: 'tr' })).toEqual({ choice: 'system', currentLanguage: 'tr', shown: 'tr' });
  });
});
