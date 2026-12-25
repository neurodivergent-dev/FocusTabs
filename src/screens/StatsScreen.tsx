import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { font, radius, space, type, useDesign } from '../constants/design';
import { MarkdownText } from '../components/MarkdownText';
import { Note, Screen, Section } from '../components/Screen';
import { Key } from '../components/device/Key';
import { SplitFlap } from '../components/device/SplitFlap';
import { aiService } from '../services/aiService';
import { soundService } from '../services/SoundService';
import { isCoachReady, useAIStore } from '../store/aiStore';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { dayKey, formatClock, goalsOfDay } from '../utils/goals';
import { averageCompletionRate, currentStreak, goalInsights, lastSevenDays } from '../utils/stats';

export interface DynamicAIInsight {
  title: string;
  desc: string;
  type: string;
}

const BAR_HEIGHT = 112;
/** Secondary text on the dark plates, which are dark in both themes. */
const PLATE_SUB = '#A3A7B3';

const minutesToMidnight = () => {
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  return Math.floor((midnight.getTime() - Date.now()) / 60000);
};

/** Counters side by side. The leaves shrink with the screen and the number of digits, so the row never breaks. */
const Counters: React.FC<{ items: { value: string; caption: string }[] }> = ({ items }) => {
  const d = useDesign();
  const { width } = useWindowDimensions();
  const leaves = items.reduce((sum, { value }) => sum + value.replace(':', '').length, 0);
  const free = width - 2 * space.l - (items.length - 1) * space.l - 12 - 2 * leaves;
  const cell = Math.min(40, Math.floor(free / leaves));
  return (
    <View style={styles.counters}>
      {items.map(({ value, caption }) => (
        <View key={caption} accessible accessibilityLabel={`${caption}: ${value}`} style={styles.counter}>
          <SplitFlap value={value} height={Math.round(cell * 1.6)} cellWidth={cell} />
          <Text maxFontSizeMultiplier={1.1} style={[styles.caption, { color: d.sub }]}>{caption}</Text>
        </View>
      ))}
    </View>
  );
};

/** How far along something is, from 0 to 1. */
const Gauge: React.FC<{ part: number }> = ({ part }) => {
  const d = useDesign();
  return (
    <View style={[styles.gauge, { backgroundColor: d.line }]}>
      <View style={[styles.gaugeFill, { width: `${Math.min(1, Math.max(0, part)) * 100}%`, backgroundColor: d.ink }]} />
    </View>
  );
};

export const StatsScreen: React.FC = () => {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { goals, completionData, fetchAllCompletions } = useDailyGoalsStore();
  const hasCoach = useAIStore(isCoachReady);

  // The history is not loaded at app start
  useFocusEffect(useCallback(() => {
    fetchAllCompletions();
  }, [fetchAllCompletions]));

  const [minutesLeft, setMinutesLeft] = useState(minutesToMidnight);
  useEffect(() => {
    const interval = setInterval(() => setMinutesLeft(minutesToMidnight()), 20000);
    return () => clearInterval(interval);
  }, []);

  const streak = currentStreak(completionData);
  // Goals planned for later days must not lower the averages
  const recorded = completionData.filter((day) => day.date <= dayKey());
  const weekly = Math.round(averageCompletionRate(recorded, 7));
  const monthly = Math.round(averageCompletionRate(recorded, 30));
  const totalCompleted = completionData.reduce((sum, day) => sum + day.completedCount, 0);
  const totalFocus = goals.reduce((sum, goal) => sum + (goal.focusTime || 0), 0);
  const week = lastSevenDays(completionData);
  const today = goalsOfDay(goals);
  const insights = useMemo(() => goalInsights(goals), [goals]);
  const topFocus = useMemo(
    () => goals.filter((goal) => goal.focusTime > 0).sort((a, b) => b.focusTime - a.focusTime).slice(0, 5),
    [goals]
  );

  const category = insights ? t(`common.categories.${insights.topCategory}`) : '-';
  // 4 January 1970 was a Sunday. Noon, because at midnight old time zone rules can give the day before.
  const bestDay = insights
    ? new Date(1970, 0, 4 + insights.bestDay, 12).toLocaleDateString(i18n.language, { weekday: 'long' })
    : '-';

  const [comment, setComment] = useState<string | null>(null);
  const [aiInsights, setAiInsights] = useState<DynamicAIInsight[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const askCoach = async () => {
    soundService.playClick();
    setIsLoading(true);
    setHasFailed(false);
    setComment(null);
    setAiInsights([]);
    const summary = { weeklyRate: weekly, streak, total: totalCompleted, bestDay, topCategory: category };
    try {
      const [insight, badges] = await Promise.all([
        aiService.getPerformanceInsight(summary, i18n.language),
        aiService.getWeeklyInsights(summary, i18n.language),
      ]);
      if (insight) setComment(insight);
      if (badges?.length) setAiInsights(badges);
      setHasFailed(!insight && !badges?.length);
    } catch (error) {
      console.error('AI stats error:', error);
      setHasFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const achievements = [
    { id: 'streak', on: streak >= 3, now: `${streak}/3`, part: streak / 3 },
    { id: 'average', on: weekly >= 70, now: t('stats.percent', { value: weekly }), part: weekly / 70 },
    { id: 'goals', on: totalCompleted >= 10, now: `${totalCompleted}/10`, part: totalCompleted / 10 },
    { id: 'morning', on: insights?.workStyle === 'morning', now: '' },
    { id: 'focus', on: totalFocus >= 36000, now: `${Math.floor(totalFocus / 3600)}/10`, part: totalFocus / 36000 },
    { id: 'steady', on: weekly >= 90, now: t('stats.percent', { value: weekly }), part: weekly / 90 },
  ];

  // The coach's findings take the place of the ones the app counts itself
  const habits = aiInsights.length > 0
    ? aiInsights.map(({ title, desc }) => ({ value: title, caption: desc }))
    : insights
      ? [
          { value: category, caption: t('stats.insights.topCategory') },
          { value: bestDay, caption: t('stats.insights.productiveDay') },
          ...(insights.workStyle === 'balanced'
            ? []
            : [{ value: t(`stats.insights.${insights.workStyle}`), caption: t(`stats.insights.${insights.workStyle}Desc`) }]),
        ]
      : [];

  return (
    <Screen title={t('stats.title')}>
      <Counters
        items={[
          { value: String(streak).padStart(2, '0'), caption: t('stats.streak') },
          { value: String(totalCompleted).padStart(3, '0'), caption: t('stats.totalCompleted') },
          {
            value: [totalFocus / 3600, (totalFocus % 3600) / 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':'),
            caption: t('stats.focusTime'),
          },
        ]}
      />

      <Section title={t('stats.lastSevenDays')}>
        <View style={styles.week}>
          {week.map(({ date, completed, total }, index) => (
            <View
              key={date.toDateString()}
              accessible
              accessibilityLabel={`${date.toLocaleDateString(i18n.language, { weekday: 'long' })}, ${
                total ? t('bank.count', { completed, total }) : t('calendar.noGoalsForDate')
              }`}
              style={styles.day}
            >
              <Text maxFontSizeMultiplier={1.2} style={[styles.value, { color: d.ink }]}>{total ? `${completed}/${total}` : ''}</Text>
              <View style={[styles.bar, { height: total ? Math.max(2, (completed / total) * BAR_HEIGHT) : 0, backgroundColor: d.ink }]} />
              <View style={[styles.base, { backgroundColor: d.line }]} />
              <Text maxFontSizeMultiplier={1.2} style={[styles.weekday, index === 6 ? { color: d.ink, fontFamily: font.bold } : { color: d.sub }]}>
                {date.toLocaleDateString(i18n.language, { weekday: 'short' })}
              </Text>
            </View>
          ))}
        </View>
        <Note>
          {today.length === 0
            ? t('home.noGoals')
            : t('stats.today', { completed: today.filter((goal) => goal.completed).length, total: today.length })}{' '}
          {t('stats.dayLeft', { hours: Math.floor(minutesLeft / 60), minutes: minutesLeft % 60 })}
        </Note>
      </Section>

      <Section title={t('stats.average')}>
        <View style={styles.pair}>
          {[
            { caption: t('stats.weekly'), rate: weekly },
            { caption: t('stats.monthly'), rate: monthly },
          ].map(({ caption, rate }) => (
            <View key={caption} accessible style={styles.half}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.rate, { color: d.ink }]}>{t('stats.percent', { value: rate })}</Text>
              <Gauge part={rate / 100} />
              <Text style={[styles.caption, { color: d.sub }]}>{caption}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title={t('stats.insights.title')}>
        {habits.length > 0 ? (
          <View style={[styles.plate, { backgroundColor: d.flap }]}>
            {habits.map(({ value, caption }, index) => (
              <View key={index} accessible style={[styles.habit, index > 0 && { borderTopWidth: 2, borderTopColor: d.hinge }]}>
                <Text style={[styles.caption, { color: PLATE_SUB }]}>{caption}</Text>
                <Text maxFontSizeMultiplier={1.3} style={[styles.habitValue, { color: d.flapInk }]}>{value}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Note>{t('stats.insights.noData')}</Note>
        )}
        {hasCoach && (
          <View style={styles.coach}>
            <Key label={t('stats.askCoach')} onPress={askCoach} busy={isLoading} height={52} />
            {comment && <MarkdownText content={comment} baseColor={d.ink} style={styles.comment} />}
            {hasFailed && <Text style={[styles.caption, { color: d.danger }]}>{t('settings.ai.chat.error')}</Text>}
          </View>
        )}
      </Section>

      {topFocus.length > 0 && (
        <Section title={t('stats.topFocusTasks')}>
          {topFocus.map((goal, index) => (
            <View key={goal.id} accessible style={styles.focus}>
              <View style={styles.focusLine}>
                <Text numberOfLines={2} style={[styles.focusGoal, { color: d.ink }]}>{goal.text}</Text>
                <Text maxFontSizeMultiplier={1.3} style={[index === 0 ? styles.focusFirst : styles.focusTime, { color: d.ink }]}>
                  {formatClock(goal.focusTime)}
                </Text>
              </View>
              <Gauge part={goal.focusTime / topFocus[0].focusTime} />
              <Text style={[styles.date, { color: d.sub }]}>
                {new Date(`${goal.date.split('T')[0]}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })}
              </Text>
            </View>
          ))}
        </Section>
      )}

      <Section title={t('stats.achievements.title')}>
        <View style={styles.tiles}>
          {[0, 2, 4].map((start) => (
            <View key={start} style={styles.tileRow}>
              {achievements.slice(start, start + 2).map(({ id, on, now, part }) => (
                <View
                  key={id}
                  accessible
                  accessibilityLabel={`${t(`stats.achievements.${id}`)}. ${t(`stats.achievements.${id}Desc`)} ${now}`}
                  accessibilityState={{ checked: on }}
                  style={[styles.tile, { backgroundColor: on ? d.flap : d.panel, borderColor: on ? d.flap : d.line }]}
                >
                  <View style={styles.tileTop}>
                    <Text maxFontSizeMultiplier={1.2} style={[styles.tileTitle, { color: on ? d.flapInk : d.ink }]}>{t(`stats.achievements.${id}`)}</Text>
                    {on && <Check size={22} strokeWidth={3} color={d.flapInk} />}
                  </View>
                  <Text style={[styles.tileDesc, { color: on ? PLATE_SUB : d.sub }]}>{t(`stats.achievements.${id}Desc`)}</Text>
                  {!on && part !== undefined && (
                    <View style={styles.tileProgress}>
                      <Text style={[styles.tileNow, { color: d.ink }]}>{now}</Text>
                      <Gauge part={part} />
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
};

const styles = StyleSheet.create({
  counters: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.s, marginBottom: space.xl },
  counter: { gap: space.s },
  caption: { fontFamily: font.regular, fontSize: type.label },
  week: { flexDirection: 'row', height: BAR_HEIGHT + 52, alignItems: 'flex-end' },
  day: { flex: 1, alignItems: 'center' },
  value: { fontFamily: font.bold, fontSize: type.small, marginBottom: space.xs },
  bar: { width: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  base: { height: 1, alignSelf: 'stretch' },
  weekday: { fontFamily: font.regular, fontSize: type.small, marginTop: space.xs },
  pair: { flexDirection: 'row', gap: space.l },
  half: { flex: 1, gap: space.s },
  rate: { fontFamily: font.bold, fontSize: 48, lineHeight: 56, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  gauge: { height: 6, borderRadius: 3, overflow: 'hidden' },
  gaugeFill: { height: 6, borderRadius: 3 },
  plate: { borderRadius: radius, paddingHorizontal: space.l - 4 },
  habit: { paddingVertical: space.m + 2, gap: 2 },
  habitValue: { fontFamily: font.bold, fontSize: 28, lineHeight: 35, letterSpacing: -0.5 },
  coach: { gap: space.m, marginTop: space.m },
  comment: { fontFamily: font.regular, fontSize: type.body, lineHeight: 25 },
  focus: { gap: 6, paddingVertical: space.m },
  focusLine: { flexDirection: 'row', alignItems: 'flex-end', gap: space.m },
  focusGoal: { flex: 1, fontFamily: font.regular, fontSize: type.body, lineHeight: 23 },
  focusTime: { fontFamily: font.bold, fontSize: type.title, lineHeight: 27, fontVariant: ['tabular-nums'] },
  focusFirst: { fontFamily: font.bold, fontSize: type.display, lineHeight: 38, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  date: { fontFamily: font.regular, fontSize: type.small, lineHeight: 17 },
  tiles: { gap: space.s },
  tileRow: { flexDirection: 'row', gap: space.s },
  tile: { flex: 1, borderWidth: 1, borderRadius: radius, padding: space.m, gap: space.xs },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: space.xs },
  tileTitle: { flexShrink: 1, fontFamily: font.bold, fontSize: 20, lineHeight: 25 },
  tileDesc: { fontFamily: font.regular, fontSize: type.small + 1, lineHeight: 18 },
  tileProgress: { marginTop: 'auto', paddingTop: space.s, gap: space.xs },
  tileNow: { fontFamily: font.bold, fontSize: type.label, fontVariant: ['tabular-nums'] },
});
