import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { GoalSheet } from '../components/GoalSheet';
import { Note, Row, Screen, Section } from '../components/Screen';
import { useGoalRemoval } from '../components/UndoBar';
import { DoneBox } from '../components/device/DoneBox';
import { DayCount, MonthGrid } from '../components/device/MonthGrid';
import { SwitchBank } from '../components/device/SwitchBank';
import { soundService } from '../services/SoundService';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { useSettingsStore } from '../store/settingsStore';
import { Goal } from '../types/goal';
import { dayKey, formatClock, goalSeconds, goalsOfDay } from '../utils/goals';

export const CalendarScreen: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isUnlimited = useSettingsStore((state) => state.isUnlimitedGoalsEnabled);
  const {
    goals, completionData, fetchAllCompletions, toggleGoalCompletion, startGoalTimer, stopGoalTimer, activeTimerGoalId,
  } = useDailyGoalsStore();
  const [selected, setSelected] = useState(() => dayKey());
  const [month, setMonth] = useState(() => new Date());
  const [sheet, setSheet] = useState<{ goalId?: string } | null>(null);
  const { remove, undoBar } = useGoalRemoval();

  useFocusEffect(useCallback(() => {
    fetchAllCompletions();
  }, [fetchAllCompletions]));

  // The stored history, with days whose goals are loaded counted from the goals themselves
  const counts = useMemo(() => {
    const result: Record<string, DayCount> = {};
    completionData.forEach((day) => {
      result[day.date] = { completed: day.completedCount, total: day.totalCount };
    });
    const live: Record<string, DayCount> = {};
    goals.forEach((goal) => {
      const day = (live[goal.date.split('T')[0]] ??= { completed: 0, total: 0 });
      day.total++;
      if (goal.completed) day.completed++;
    });
    return { ...result, ...live };
  }, [completionData, goals]);

  const dayGoals = useMemo(() => goalsOfDay(goals, selected), [goals, selected]);
  const isPast = selected < dayKey();
  const slots = isUnlimited ? Math.max(3, dayGoals.length + 1) : Math.max(3, dayGoals.length);
  const openGoal = sheet?.goalId ? dayGoals.find((goal) => goal.id === sheet.goalId) : undefined;

  const select = (day: string) => {
    soundService.playClick();
    setSelected(day);
    const [year, monthNumber] = day.split('-').map(Number);
    if (monthNumber - 1 !== month.getMonth() || year !== month.getFullYear()) setMonth(new Date(year, monthNumber - 1, 1));
  };
  const toggle = async (goal: Goal) => {
    if (goal.completed) soundService.playUndo();
    else soundService.playComplete();
    if (goal.id === activeTimerGoalId) await stopGoalTimer(goal.id);
    await toggleGoalCompletion(goal.id, !goal.completed);
  };

  const [year, monthNumber, dayNumber] = selected.split('-').map(Number);
  const title = new Date(year, monthNumber - 1, dayNumber).toLocaleDateString(i18n.language, {
    day: 'numeric', month: 'long', weekday: 'long',
  });

  return (
    <View style={styles.flex}>
      <Screen title={t('calendar.title')}>
        <MonthGrid month={month} selected={selected} counts={counts} onSelect={select} onMonth={setMonth} />
        <Note>{t('calendar.legend')}</Note>

        <View style={styles.day}>
          <Section title={title}>
            {isPast ? (
              dayGoals.length === 0 ? (
                <Note>{t('calendar.noGoalsForDate')}</Note>
              ) : (
                dayGoals.map((goal) => (
                  <Row
                    key={goal.id}
                    label={goal.text}
                    desc={[t(`common.categories.${goal.category}`), goal.focusTime > 0 && formatClock(goalSeconds(goal))].filter(Boolean).join('  ·  ')}
                    onPress={() => setSheet({ goalId: goal.id })}
                    right={<DoneBox on={goal.completed} label={t('bank.done', { goal: goal.text })} onToggle={() => toggle(goal)} />}
                  />
                ))
              )
            ) : (
              <SwitchBank
                goals={dayGoals}
                slots={slots}
                height={84}
                activeId={activeTimerGoalId}
                onSwitch={(goal) => (goal.id === activeTimerGoalId ? stopGoalTimer(goal.id) : startGoalTimer(goal.id))}
                onToggleComplete={toggle}
                onOpen={(goal) => (goal.id === activeTimerGoalId ? router.push('/timer') : setSheet({ goalId: goal.id }))}
                onAdd={() => setSheet({})}
              />
            )}
          </Section>
        </View>
      </Screen>

      {undoBar}
      {sheet && (!sheet.goalId || openGoal) && (
        <GoalSheet
          goal={openGoal}
          date={selected}
          existingGoals={dayGoals.map((goal) => goal.text)}
          onClose={() => setSheet(null)}
          onDelete={(id) => {
            setSheet(null);
            remove(id);
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  day: { marginTop: 28 },
});
