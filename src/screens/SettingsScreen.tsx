import React, { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { Check, ChevronRight } from 'lucide-react-native';
import { CustomAlert } from '../components/CustomAlert';
import { Choice, Note, Row, Screen, Section } from '../components/Screen';
import { Toggle } from '../components/device/Toggle';
import { AMBIENT_SOUNDS } from '../constants/ambientSounds';
import { radius, space, useDesign } from '../constants/design';
import { LANGUAGES } from '../i18n/i18n';
import { soundService } from '../services/SoundService';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { SYSTEM_LANGUAGE, useLanguageStore } from '../store/languageStore';
import { useOnboardingStore } from '../store/onboardingStore';
import { useSettingsStore } from '../store/settingsStore';
import { useThemeStore } from '../store/themeStore';

type ThemeMode = 'light' | 'dark' | 'system';

export const SettingsScreen: React.FC = () => {
  const router = useRouter();
  const d = useDesign();
  const { t } = useTranslation();
  const { themeId, ambientSound, themeMode, setThemeMode, setIsDarkMode, setThemeId, soundsEnabled, setSoundsEnabled } = useThemeStore();
  const { choice: language, setLanguage } = useLanguageStore();
  const { isUnlimitedGoalsEnabled, setUnlimitedGoalsEnabled } = useSettingsStore();
  const [alert, setAlert] = useState<'reset' | 'unlimited' | null>(null);

  const ambient = AMBIENT_SOUNDS.find(({ id }) => id === ambientSound) ?? AMBIENT_SOUNDS[0];

  const changeMode = (mode: ThemeMode) => {
    setThemeMode(mode);
    if (mode !== 'system') setIsDarkMode(mode === 'dark');
  };

  const rateApp = async () => {
    const url = 'https://play.google.com/store/apps/details?id=com.melihcandemir.focustabs';
    if (await Linking.canOpenURL(url)) Linking.openURL(url);
  };

  const resetAllData = async () => {
    setAlert(null);
    try {
      await useDailyGoalsStore.getState().clearGoals();
      useOnboardingStore.getState().resetState();
      setThemeId('default');
      setThemeMode('system');
      useLanguageStore.getState().resetState();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/onboarding');
    } catch (error) {
      console.error('Reset data error:', error);
    }
  };

  // Five quick taps on the version open the hidden screen
  const taps = useRef({ count: 0, last: 0 });
  const tapVersion = () => {
    const now = Date.now();
    taps.current = { count: now - taps.current.last > 1000 ? 1 : taps.current.count + 1, last: now };
    if (taps.current.count >= 5) {
      taps.current.count = 0;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push('/easter-egg');
    }
  };

  return (
    <>
      <Screen title={t('settings.title')}>
        <Section title={t('settings.appearance')}>
          <Choice<ThemeMode>
            value={themeMode}
            onChange={changeMode}
            options={(['light', 'dark', 'system'] as const).map((id) => ({ id, label: t(`settings.themeOptions.${id}`) }))}
          />
          <View style={styles.gap} />
          <Choice
            value={language}
            onChange={setLanguage}
            options={[{ id: LANGUAGES.TR, label: 'Türkçe' }, { id: LANGUAGES.EN, label: 'English' }, { id: SYSTEM_LANGUAGE, label: t('settings.themeOptions.system') }]}
          />
          <View style={styles.gap} />
          <Row
            label={t('themeSettings.themes')}
            desc={t(`themeNames.${themeId}`)}
            onPress={() => router.push('/theme-settings')}
            right={
              <View style={styles.current}>
                <View style={[styles.swatch, { backgroundColor: d.accent }]}>
                  <Check size={20} strokeWidth={3} color={d.onAccent} />
                </View>
                <ChevronRight size={20} color={d.sub} />
              </View>
            }
          />
          <Row
            label={t('themeSettings.ambientSounds')}
            desc={t(`themeSettings.${ambient.name}`)}
            onPress={() => router.push('/theme-settings')}
            right={
              <View style={styles.current}>
                <View style={styles.swatch}>
                  <ambient.Icon size={24} color={d.ink} />
                </View>
                <ChevronRight size={20} color={d.sub} />
              </View>
            }
          />
          <Row
            label={t('settings.uiSounds')}
            desc={t('settings.uiSoundsDescription')}
            right={
              <Toggle
                on={soundsEnabled}
                label={t('settings.uiSounds')}
                onChange={(on) => {
                  setSoundsEnabled(on);
                  if (on) soundService.playComplete();
                }}
              />
            }
          />
        </Section>

        <Section title={t('tabs.goals')}>
          <Row
            label={t('settings.powerMode.title')}
            desc={t('settings.powerMode.description')}
            right={
              <Toggle
                on={isUnlimitedGoalsEnabled}
                label={t('settings.powerMode.title')}
                onChange={(on) => {
                  soundService.playClick();
                  if (on) setAlert('unlimited');
                  else setUnlimitedGoalsEnabled(false);
                }}
              />
            }
          />
          <Row label={t('settings.ai.title')} desc={t('settings.ai.description')} onPress={() => router.push('/ai-settings')} />
          <Row label={t('backup.title')} desc={t('backup.description')} onPress={() => router.push('/backup-settings')} />
        </Section>

        <Section title={t('settings.about')}>
          <Row label={t('settings.rateApp')} onPress={rateApp} />
          <Row label={t('about.title')} onPress={() => router.push('/about')} />
          <Row label={t('privacy.title')} onPress={() => router.push('/privacy-policy')} />
          <Row danger label={t('settings.resetAllData')} desc={t('settings.resetAllDataDescription')} onPress={() => setAlert('reset')} />
          <Pressable onPress={tapVersion} accessible={false} style={styles.version}>
            <Note>FocusTabs {Constants.expoConfig?.version || '1.0.0'}</Note>
          </Pressable>
        </Section>
      </Screen>

      <CustomAlert
        visible={alert === 'reset'}
        title={t('settings.clearDataConfirmTitle')}
        message={t('settings.clearDataConfirmMessage')}
        type="danger"
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        onConfirm={resetAllData}
        onCancel={() => setAlert(null)}
      />
      <CustomAlert
        visible={alert === 'unlimited'}
        title={t('settings.powerMode.confirmTitle')}
        message={t('settings.powerMode.confirmMessage')}
        type="warning"
        confirmText={t('settings.powerMode.confirm')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          setUnlimitedGoalsEnabled(true);
          setAlert(null);
        }}
        onCancel={() => setAlert(null)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  gap: { height: space.m },
  current: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  swatch: { width: 52, height: 36, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  version: { minHeight: 48, justifyContent: 'center' },
});
