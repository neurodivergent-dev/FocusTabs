import React, { useEffect, useMemo } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Key } from '../src/components/device/Key';
import { SplitFlap } from '../src/components/device/SplitFlap';
import { font, radius, space, type, useDesign } from '../src/constants/design';
import { useDailyGoalsStore } from '../src/store/dailyGoalsStore';
import { usePomodoroStore } from '../src/store/pomodoroStore';
import { useThemeStore } from '../src/store/themeStore';
import { formatClock } from '../src/utils/goals';

export default function PomodoroScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const d = useDesign();
  const { width } = useWindowDimensions();
  const { t } = useTranslation();
  const triggerSound = useThemeStore(state => state.triggerSound);

  const {
    isActive,
    isPaused,
    mode,
    timeLeft,
    selectedGoalId,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    tick,
    switchMode,
  } = usePomodoroStore();

  const { goals } = useDailyGoalsStore();
  const selectedGoal = useMemo(() => goals.find(g => g.id === selectedGoalId), [goals, selectedGoalId]);

  // Timer logic
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isActive && !isPaused && timeLeft > 0) {
      interval = setInterval(() => {
        tick();
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      // Timer finished
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      triggerSound('fanfare');
      switchMode();
    }
    return () => clearInterval(interval);
  }, [isActive, isPaused, timeLeft, tick, triggerSound, switchMode]);

  const handleToggle = () => {
    if (!isActive) {
      startTimer(selectedGoalId);
    } else if (isPaused) {
      resumeTimer();
    } else {
      pauseTimer();
    }
  };

  const inner = Math.min(width, 520) - space.l * 2;
  const cell = Math.floor((inner - 38) / 4);
  const isRunning = isActive && !isPaused;

  return (
    <View style={[styles.screen, { backgroundColor: d.body, paddingTop: insets.top + space.s, paddingBottom: insets.bottom + space.l }]}>
      <StatusBar barStyle={d.isDarkMode ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />
      <View style={styles.column}>
        <View style={styles.top}>
          <Text style={[styles.title, { color: d.ink }]}>Pomodoro</Text>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={styles.close}
          >
            <X size={24} color={d.ink} />
          </Pressable>
        </View>

        <SplitFlap value={formatClock(timeLeft)} height={Math.round(cell * 1.55)} cellWidth={cell} />

        <View style={styles.flex}>
          <Text style={[styles.caption, { color: d.sub }]}>
            {t(mode === 'work' ? 'pomodoro.focusingOn' : 'pomodoro.readyForBreak')}
          </Text>
          <Text style={[styles.goal, { color: d.ink }]}>{selectedGoal ? selectedGoal.text : t('pomodoro.noGoalSelected')}</Text>
        </View>

        <View accessibilityRole="radiogroup" style={[styles.modes, { backgroundColor: d.well }]}>
          {(['work', 'break'] as const).map((option) => (
            <Key
              key={option}
              role="radio"
              latched={mode === option}
              label={t(option === 'work' ? 'pomodoro.workMode' : 'pomodoro.breakMode')}
              onPress={() => mode !== option && switchMode()}
              height={60}
              style={styles.flex}
            />
          ))}
        </View>
        <View style={styles.keys}>
          <Key label={t('bank.reset')} onPress={resetTimer} height={64} style={styles.flex} />
          <Key accent label={t(isRunning ? 'bank.pause' : 'bank.resume')} onPress={handleToggle} height={64} style={styles.main} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 520, paddingHorizontal: space.l },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.s },
  title: { fontFamily: font.bold, fontSize: type.title },
  close: { width: 48, height: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  caption: { fontFamily: font.regular, fontSize: type.label, marginTop: space.l },
  goal: { fontFamily: font.bold, fontSize: type.title, lineHeight: 29, marginTop: space.xs },
  modes: { flexDirection: 'row', gap: space.s, padding: space.s, borderRadius: radius, marginBottom: space.m },
  keys: { flexDirection: 'row', gap: space.s },
  flex: { flex: 1 },
  main: { flex: 1.5 },
});
