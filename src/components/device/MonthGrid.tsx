import React, { useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { font, space, type, useDesign } from '../../constants/design';
import { dayKey, dayMarks, flapMonth, monthWeeks } from '../../utils/goals';
import { Key } from './Key';
import { SplitFlap } from './SplitFlap';

export interface DayCount {
  completed: number;
  total: number;
}

interface MonthGridProps {
  month: Date;
  selected: string;
  counts: Record<string, DayCount>;
  onSelect: (day: string) => void;
  onMonth: (month: Date) => void;
}

/** A month in which every day carries up to three tabs, one per goal. */
export const MonthGrid: React.FC<MonthGridProps> = ({ month, selected, counts, onSelect, onMonth }) => {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const today = dayKey();

  const move = (step: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
  const moveRef = useRef(move);
  moveRef.current = move;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 2,
      onPanResponderRelease: (_, { dx }) => {
        if (Math.abs(dx) > 50) moveRef.current(dx < 0 ? 1 : -1);
      },
    })
  ).current;

  return (
    <View {...swipe.panHandlers}>
      <View style={styles.top}>
        <SplitFlap
          value={flapMonth(month, i18n.language)}
          height={40}
          cellWidth={26}
          label={month.toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' })}
        />
        <View style={styles.arrows}>
          <Key tight label={t('calendar.previousMonth')} onPress={() => move(-1)} height={48} style={styles.arrow}>
            <ChevronLeft size={20} color={d.ink} />
          </Key>
          <Key tight label={t('calendar.nextMonth')} onPress={() => move(1)} height={48} style={styles.arrow}>
            <ChevronRight size={20} color={d.ink} />
          </Key>
        </View>
      </View>

      <View style={styles.week} accessible={false} importantForAccessibility="no-hide-descendants">
        {weeks[0].map((date) => (
          <Text key={date.getDay()} maxFontSizeMultiplier={1.2} style={[styles.weekday, { color: d.sub }]}>
            {date.toLocaleDateString(i18n.language, { weekday: 'short' })}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={dayKey(week[0])} style={styles.week}>
          {week.map((date) => {
            const day = dayKey(date);
            const count = counts[day];
            const isSelected = day === selected;
            const isOutside = date.getMonth() !== month.getMonth();
            const color = isSelected ? d.onAccent : isOutside ? d.sub : d.ink;
            return (
              <Pressable
                key={day}
                onPress={() => onSelect(day)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={[
                  date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', weekday: 'long' }),
                  count?.total ? t('bank.count', { ...count }) : t('calendar.noGoalsForDate'),
                ].join(', ')}
                style={[styles.day, isSelected && { backgroundColor: d.accent }]}
              >
                <Text
                  maxFontSizeMultiplier={1.2}
                  style={[styles.number, { color }, day === today && styles.today]}
                >
                  {date.getDate()}
                </Text>
                <View style={styles.marks}>
                  {dayMarks(count).map((done, index) => (
                    <View key={index} style={[styles.mark, { backgroundColor: color, opacity: done ? 1 : isSelected ? 0.4 : 0.2 }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.m },
  arrows: { flexDirection: 'row', gap: space.s },
  arrow: { width: 44 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: font.regular, fontSize: type.small, paddingVertical: space.xs },
  day: { flex: 1, height: 50, borderRadius: 6, alignItems: 'center', justifyContent: 'center', gap: 5 },
  number: { fontFamily: font.regular, fontSize: type.body, fontVariant: ['tabular-nums'] },
  today: { fontFamily: font.bold, textDecorationLine: 'underline' },
  marks: { flexDirection: 'row', gap: 2, height: 6 },
  mark: { width: 9, height: 5, borderRadius: 1 },
});
