import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { Key } from '../src/components/device/Key';
import { SplitFlap } from '../src/components/device/SplitFlap';
import { StepList } from '../src/components/StepList';
import { font, radius, space, type, useDesign } from '../src/constants/design';
import notificationService from '../src/services/NotificationService';
import { soundService } from '../src/services/SoundService';
import { useDailyGoalsStore } from '../src/store/dailyGoalsStore';
import { formatClock, goalSeconds, goalsOfDay } from '../src/utils/goals';

export default function TimerScreen() {
  const d = useDesign();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { t } = useTranslation();
  const { goals, activeTimerGoalId, startGoalTimer, stopGoalTimer, resetGoalTimer, toggleGoalCompletion } = useDailyGoalsStore();

  // The goal stays on screen while it is paused, when no timer is active any more
  const [goalId, setGoalId] = useState(activeTimerGoalId);
  useEffect(() => {
    if (activeTimerGoalId) setGoalId(activeTimerGoalId);
  }, [activeTimerGoalId]);

  const goal = goals.find((g) => g.id === goalId);
  const isRunning = goal !== undefined && goal.id === activeTimerGoalId;
  const clock = goal ? formatClock(goalSeconds(goal)) : '';
  const isOver = Boolean(goal?.targetTime && goal.focusTime >= goal.targetTime);

  const goalText = goal?.text;
  useEffect(() => {
    if (!isRunning || !goalText) {
      notificationService.cancelNotification('focus-timer');
      return;
    }
    notificationService.sendFocusNotification(t('common.focusActive'), `${goalText} • ${clock}`, true);
  }, [isRunning, goalText, clock, t]);
  useEffect(() => () => { notificationService.cancelNotification('focus-timer'); }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const isMissing = !goal;
  useEffect(() => {
    if (isMissing) close();
  }, [isMissing]);
  if (!goal) return null;

  const leave = async () => {
    if (isRunning) {
      soundService.playTimer();
      await stopGoalTimer(goal.id);
    }
    close();
  };
  const toggle = () => {
    soundService.playTimer();
    if (isRunning) stopGoalTimer(goal.id);
    else startGoalTimer(goal.id, isOver ? goal.targetTime : undefined);
  };
  const reset = () => {
    soundService.playUndo();
    resetGoalTimer(goal.id);
  };
  const finish = async () => {
    soundService.playComplete();
    if (isRunning) await stopGoalTimer(goal.id);
    await toggleGoalCompletion(goal.id, true);
    close();
  };

  const today = goalsOfDay(goals);
  const steps = goal.subTasks ?? [];
  const inner = Math.min(width, 520) - space.l * 2;
  // Minutes above seconds when there is room for it, otherwise one row
  const isStacked = clock.length === 5 && steps.length === 0 && height >= 720;
  const digits = clock.replace(/:/g, '').length;
  const colons = clock.length - digits;
  const rowCell = Math.floor((inner - colons * 18 - clock.length * 5) / digits);
  const rowHeight = Math.round(Math.min(rowCell * 1.55, height * 0.2));
  const stackCell = Math.floor((inner - 8) / 2);
  const stackHeight = Math.round(Math.min(stackCell * 1.12, (height - insets.top - insets.bottom - 380) / 2));

  return (
    <View style={[styles.screen, { backgroundColor: d.body, paddingTop: insets.top + space.s, paddingBottom: insets.bottom + space.l }]}>
      <StatusBar barStyle={d.isDarkMode ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      <View style={styles.column}>
        <View style={styles.top}>
          <Text style={[styles.state, { color: d.sub }]}>
            {t(isRunning ? (goal.targetTime ? 'bank.remaining' : 'common.focus') : 'bank.paused')}
          </Text>
          <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
            <X size={24} color={d.ink} />
          </Pressable>
        </View>

        {isStacked ? (
          <View accessible accessibilityLabel={clock} style={styles.stack}>
            <SplitFlap value={clock.slice(0, 2)} height={stackHeight} cellWidth={stackCell} />
            <SplitFlap value={clock.slice(3)} height={stackHeight} cellWidth={stackCell} />
          </View>
        ) : (
          <SplitFlap value={clock} height={rowHeight} cellWidth={rowCell} />
        )}

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={[styles.goal, { color: d.ink }]}>{goal.text}</Text>
          {steps.length > 0 && <StepList goal={goal} />}
        </ScrollView>

        {today.length > 1 && today.length <= 6 && (
          <View accessibilityRole="radiogroup" style={[styles.bank, { backgroundColor: d.well }]}>
            {today.map((other, index) => (
              <Key
                key={other.id}
                role="radio"
                label={other.text}
                latched={other.id === goal.id}
                disabled={other.completed}
                onPress={() => {
                  if (other.id === goal.id) return;
                  soundService.playTimer();
                  startGoalTimer(other.id);
                }}
                height={60}
                style={styles.flex}
              >
                <Text
                  allowFontScaling={false}
                  style={[styles.number, { color: other.id === goal.id ? d.onAccent : d.ink }]}
                >
                  {index + 1}
                </Text>
              </Key>
            ))}
          </View>
        )}

        <View style={styles.keys}>
          <Key label={t('bank.reset')} onPress={reset} height={64} style={styles.flex} />
          <Key accent label={t(isRunning ? 'bank.pause' : 'bank.resume')} onPress={toggle} height={64} style={styles.main} />
          <Key label={t('bank.finish')} onPress={finish} height={64} style={styles.flex} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 520, paddingHorizontal: space.l },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.s },
  state: { fontFamily: font.regular, fontSize: type.body },
  close: { width: 48, height: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  stack: { gap: space.s },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: space.l, paddingBottom: space.m, gap: space.m },
  goal: { fontFamily: font.bold, fontSize: type.title, lineHeight: 29 },
  bank: { flexDirection: 'row', gap: space.s, padding: space.s, borderRadius: radius, marginBottom: space.m },
  number: { fontFamily: font.bold, fontSize: type.title },
  keys: { flexDirection: 'row', gap: space.s },
  flex: { flex: 1 },
  main: { flex: 1.5 },
});
