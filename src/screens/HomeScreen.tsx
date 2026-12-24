import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { font, space, type, useDesign } from '../constants/design';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { useSettingsStore } from '../store/settingsStore';
import { useThemeStore } from '../store/themeStore';
import { useDailyReset } from '../hooks/useDailyReset';
import { soundService } from '../services/SoundService';
import { Goal } from '../types/goal';
import { dayKey, flapDate, goalsOfDay } from '../utils/goals';
import { Celebration } from '../components/Celebration';
import { GoalSheet } from '../components/GoalSheet';
import { useGoalRemoval } from '../components/UndoBar';
import { SplitFlap } from '../components/device/SplitFlap';
import { SwitchBank } from '../components/device/SwitchBank';

const DAILY_GOALS = 3;

export const HomeScreen: React.FC = () => {
  useDailyReset();
  const d = useDesign();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { t, i18n } = useTranslation();
  const setIsZenMode = useThemeStore((state) => state.setIsZenMode);
  const isUnlimited = useSettingsStore((state) => state.isUnlimitedGoalsEnabled);
  const {
    goals, fetchGoals, toggleGoalCompletion, startGoalTimer, stopGoalTimer, activeTimerGoalId,
  } = useDailyGoalsStore();

  // The date is on display, so it has to follow midnight and returning to the app
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setToday((shown) => (dayKey(shown) === dayKey() ? shown : new Date()));
    const interval = setInterval(refresh, 30000);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    fetchGoals().then(() => setIsReady(true));
  }, [fetchGoals]);

  // Open the focus screen when a timer starts, wherever it was started from
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const isRunning = activeTimerGoalId !== null;
  useEffect(() => {
    if (isRunning && pathnameRef.current !== '/timer') router.push('/timer');
  }, [isRunning]);

  const todayGoals = useMemo(() => goalsOfDay(goals, dayKey(today)), [goals, today]);
  const completed = todayGoals.filter((goal) => goal.completed).length;
  const total = Math.max(DAILY_GOALS, todayGoals.length);
  const slots = isUnlimited ? Math.max(DAILY_GOALS, todayGoals.length + 1) : total;

  // Three switches fill the screen; a longer bank gets smaller switches and scrolls
  const room = (windowHeight - insets.top - insets.bottom - 280) / DAILY_GOALS;
  const switchHeight = slots > DAILY_GOALS ? 84 : Math.round(Math.min(168, Math.max(92, room)));

  const [sheet, setSheet] = useState<{ goalId?: string } | null>(null);
  const openGoal = sheet?.goalId ? todayGoals.find((goal) => goal.id === sheet.goalId) : undefined;

  const { remove, undoBar } = useGoalRemoval();

  // Celebrate the moment the third goal is finished, not every visit to a finished day
  const [isCelebrating, setIsCelebrating] = useState(false);
  const previousCompleted = useRef<number | null>(null);
  useEffect(() => {
    if (!isReady) return;
    const before = previousCompleted.current;
    previousCompleted.current = completed;
    if (completed < DAILY_GOALS) {
      setIsCelebrating(false);
    } else if (before !== null && before < DAILY_GOALS && todayGoals.length === DAILY_GOALS) {
      const timer = setTimeout(() => setIsCelebrating(true), 500);
      return () => clearTimeout(timer);
    }
  }, [completed, todayGoals.length, isReady]);

  const toggleComplete = async (goal: Goal) => {
    if (goal.completed) soundService.playUndo();
    else soundService.playComplete();
    if (goal.id === activeTimerGoalId) await stopGoalTimer(goal.id);
    await toggleGoalCompletion(goal.id, !goal.completed);
  };

  const enterZen = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsZenMode(true);
  };

  const weekday = today.toLocaleDateString(i18n.language, { weekday: 'long' });

  return (
    <View style={[styles.screen, { backgroundColor: d.body }]}>
      <StatusBar barStyle={d.isDarkMode ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.s }]}>
        <View style={styles.top}>
          <Text style={[styles.weekday, { color: d.ink }]}>{weekday}</Text>
          <Pressable onPress={enterZen} accessibilityRole="button" style={styles.zen}>
            <Text style={[styles.zenText, { color: d.ink }]}>{t('bank.zen')}</Text>
          </Pressable>
        </View>

        <View style={styles.display}>
          <SplitFlap
            value={flapDate(today, i18n.language)}
            height={48}
            label={today.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })}
          />
          <SplitFlap value={`${completed}/${total}`} height={48} label={t('bank.count', { completed, total })} />
        </View>

        <SwitchBank
          goals={todayGoals}
          slots={slots}
          height={switchHeight}
          activeId={activeTimerGoalId}
          onSwitch={(goal) => (goal.id === activeTimerGoalId ? stopGoalTimer(goal.id) : startGoalTimer(goal.id))}
          onToggleComplete={toggleComplete}
          onOpen={(goal) => (goal.id === activeTimerGoalId ? router.push('/timer') : setSheet({ goalId: goal.id }))}
          onAdd={() => setSheet({})}
        />

        <Text style={[styles.note, { color: d.sub }]}>
          {t(completed > 0 && completed === todayGoals.length ? 'home.allCompleted' : 'bank.hint')}
        </Text>
      </ScrollView>

      {undoBar}

      {sheet && (!sheet.goalId || openGoal) && (
        <GoalSheet
          goal={openGoal}
          existingGoals={todayGoals.map((goal) => goal.text)}
          onClose={() => setSheet(null)}
          onDelete={(id) => {
            setSheet(null);
            remove(id);
          }}
        />
      )}

      <Celebration visible={isCelebrating} goals={todayGoals.map((goal) => goal.text)} />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.l, paddingBottom: 88 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  weekday: { flex: 1, fontFamily: font.bold, fontSize: type.title },
  zen: { minHeight: 48, minWidth: 48, alignItems: 'flex-end', justifyContent: 'center' },
  zenText: { fontFamily: font.regular, fontSize: type.body, textDecorationLine: 'underline' },
  display: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.s, marginBottom: space.l },
  note: { fontFamily: font.regular, fontSize: type.label, lineHeight: 20, marginTop: space.m },
});
