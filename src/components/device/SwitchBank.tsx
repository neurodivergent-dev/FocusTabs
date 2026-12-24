import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import { font, radius, space, type, useDesign } from '../../constants/design';
import { Goal } from '../../types/goal';
import { soundService } from '../../services/SoundService';
import { formatClock, goalSeconds } from '../../utils/goals';
import { Key } from './Key';
import { DoneBox } from './DoneBox';

interface SwitchBankProps {
  goals: Goal[];
  /** Total number of switches; the ones without a goal ask for one. */
  slots: number;
  /** Height of one switch. */
  height: number;
  activeId: string | null;
  onSwitch: (goal: Goal) => void;
  onToggleComplete: (goal: Goal) => void;
  onOpen: (goal: Goal) => void;
  onAdd: () => void;
}

/** Interlocked switches: pressing one releases the other, as only one goal can run. */
export const SwitchBank: React.FC<SwitchBankProps> = ({
  goals, slots, height, activeId, onSwitch, onToggleComplete, onOpen, onAdd,
}) => {
  const d = useDesign();
  const { t } = useTranslation();
  const compact = slots > 3;

  // The switch goes down first and the focus screen follows, otherwise the press is never seen
  const [pressedId, setPressedId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const press = (goal: Goal) => {
    if (timer.current) return;
    soundService.playTimer();
    if (goal.id === activeId) return onSwitch(goal);
    setPressedId(goal.id);
    timer.current = setTimeout(() => {
      timer.current = null;
      setPressedId(null);
      onSwitch(goal);
    }, 200);
  };
  const downId = pressedId ?? activeId;

  return (
    <View style={[styles.bank, { backgroundColor: d.panel, borderColor: d.line }]}>
      <View style={[styles.rail, { backgroundColor: d.well }]} />
      {Array.from({ length: slots }, (_, index) => {
        const goal = goals[index];
        const number = String(index + 1);
        const line = index > 0 && { borderTopWidth: 1, borderTopColor: d.line };

        if (!goal) {
          return (
            <View key={`empty-${index}`} style={[styles.row, { minHeight: height }]}>
              <View style={styles.keyColumn}>
                <Key label={t('bank.addTo', { number })} onPress={onAdd} height={height - 20}>
                  <Plus size={24} color={d.sub} />
                </Key>
              </View>
              <Pressable onPress={onAdd} accessible={false} importantForAccessibility="no" style={[styles.plate, line]}>
                <Text style={[styles.empty, { color: d.sub }]}>{t('bank.empty')}</Text>
              </Pressable>
            </View>
          );
        }

        const down = goal.id === downId;
        const steps = goal.subTasks ?? [];
        const meta = [
          t(`common.categories.${goal.category}`),
          goal.focusTime > 0 || goal.id === activeId ? formatClock(goalSeconds(goal)) : null,
          steps.length ? t('bank.steps', { done: steps.filter((s) => s.completed).length, total: steps.length }) : null,
        ].filter(Boolean).join('  ·  ');

        return (
          <View key={goal.id} style={[styles.row, { minHeight: height }]}>
            <View style={styles.keyColumn}>
              <Key
                role="switch"
                label={t(down ? 'bank.stop' : 'bank.start', { goal: goal.text })}
                latched={down}
                disabled={goal.completed}
                onPress={() => press(goal)}
                height={height - 20}
              >
                <Text allowFontScaling={false} style={[styles.number, { color: down ? d.onAccent : d.ink }]}>{number}</Text>
              </Key>
            </View>
            <View style={[styles.plate, styles.plateRow, line]}>
              <Pressable
                onPress={() => onOpen(goal)}
                accessibilityRole="button"
                accessibilityHint={t('bank.openHint')}
                style={styles.text}
              >
                <Text
                  numberOfLines={compact ? 2 : height >= 140 ? 4 : 3}
                  style={[
                    styles.goal,
                    compact || goal.text.length > 45 ? styles.goalSmall : styles.goalLarge,
                    { color: goal.completed ? d.sub : d.ink },
                    goal.completed && styles.done,
                  ]}
                >
                  {goal.text}
                </Text>
                <Text numberOfLines={1} style={[styles.meta, { color: d.sub }]}>{meta}</Text>
              </Pressable>
              <DoneBox
                on={goal.completed}
                label={t('bank.done', { goal: goal.text })}
                onToggle={() => onToggleComplete(goal)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
};

const KEY_COLUMN = 92;

const styles = StyleSheet.create({
  bank: { borderWidth: 1, borderRadius: radius, overflow: 'hidden' },
  rail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: KEY_COLUMN },
  row: { flexDirection: 'row' },
  keyColumn: { width: KEY_COLUMN, paddingHorizontal: 10, justifyContent: 'center' },
  number: { fontFamily: font.bold, fontSize: type.display },
  plate: { flex: 1, justifyContent: 'center', paddingLeft: space.l - 4 },
  plateRow: { flexDirection: 'row', alignItems: 'center', paddingRight: space.xs },
  text: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', paddingVertical: space.m, gap: space.xs },
  goal: { fontFamily: font.bold },
  goalSmall: { fontSize: type.body, lineHeight: 22 },
  goalLarge: { fontSize: 20, lineHeight: 26 },
  done: { fontFamily: font.regular, textDecorationLine: 'line-through' },
  meta: { fontFamily: font.regular, fontSize: type.label, fontVariant: ['tabular-nums'] },
  empty: { fontFamily: font.regular, fontSize: type.body },
});
