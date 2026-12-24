import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { font, radius, space, type, useDesign } from '../constants/design';
import { soundService } from '../services/SoundService';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';

/** Deletes a goal, stopping its timer first, and offers to undo it for five seconds. */
export const useGoalRemoval = () => {
  const [isVisible, setIsVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setIsVisible(false);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const remove = async (id: string) => {
    const { activeTimerGoalId, stopGoalTimer, deleteGoal } = useDailyGoalsStore.getState();
    soundService.playDelete();
    if (id === activeTimerGoalId) await stopGoalTimer(id);
    await deleteGoal(id);
    hide();
    setIsVisible(true);
    timer.current = setTimeout(() => setIsVisible(false), 5000);
  };
  return { remove, undoBar: isVisible ? <UndoBar onDone={hide} /> : null };
};

const UndoBar: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const d = useDesign();
  const { t } = useTranslation();
  const undoDelete = useDailyGoalsStore((state) => state.undoDelete);
  return (
    <Animated.View entering={FadeInDown} exiting={FadeOut} style={[styles.bar, { backgroundColor: d.ink }]}>
      <Text style={[styles.text, { color: d.body }]}>{t('common.goalDeleted')}</Text>
      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() => {
          onDone();
          soundService.playUndo();
          undoDelete();
        }}
      >
        <Text style={[styles.action, { color: d.body }]}>{t('common.undo')}</Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: space.l, right: space.l, bottom: space.m, minHeight: 56, borderRadius: radius,
    paddingLeft: space.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  text: { fontFamily: font.regular, fontSize: type.body },
  button: { minHeight: 56, paddingHorizontal: space.l, justifyContent: 'center' },
  action: { fontFamily: font.bold, fontSize: type.body, textDecorationLine: 'underline' },
});
