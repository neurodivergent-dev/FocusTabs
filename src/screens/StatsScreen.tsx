import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { font, space, type, useDesign } from '../constants/design';
import { MarkdownText } from '../components/MarkdownText';
import { Note, Row, Screen, Section } from '../components/Screen';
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
  // 4 January 1970 was a Sunday
  const bestDay = insights
    ? new Date(1970, 0, 4 + insights.bestDay).toLocaleDateString(i18n.language, { weekday: 'long' })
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
    { id: 'streak', on: streak >= 3, now: `${streak}/3` },
    { id: 'average', on: weekly >= 70, now: t('stats.percent', { value: weekly }) },
    { id: 'goals', on: totalCompleted >= 10, now: `${totalCompleted}/10` },
    { id: 'morning', on: insights?.workStyle === 'morning', now: '' },
    { id: 'focus', on: totalFocus >= 36000, now: `${Math.floor(totalFocus / 3600)}/10` },
    { id: 'steady', on: weekly >= 90, now: t('stats.percent', { value: weekly }) },
  ];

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
          {week.map(({ date, completed, total }) => (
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
              <Text maxFontSizeMultiplier={1.2} style={[styles.weekday, { color: d.sub }]}>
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
        <Row label={t('stats.weekly')} right={<Text style={[styles.number, { color: d.ink }]}>{t('stats.percent', { value: weekly })}</Text>} />
        <Row label={t('stats.monthly')} right={<Text style={[styles.number, { color: d.ink }]}>{t('stats.percent', { value: monthly })}</Text>} />
      </Section>

      <Section title={t('stats.insights.title')}>
        {hasCoach && (
          <View style={styles.coach}>
            <Key label={t('stats.askCoach')} onPress={askCoach} busy={isLoading} height={52} />
            {comment && <MarkdownText content={comment} baseColor={d.ink} style={styles.comment} />}
            {hasFailed && <Text style={[styles.caption, { color: d.danger }]}>{t('settings.ai.chat.error')}</Text>}
          </View>
        )}
        {aiInsights.length > 0 ? (
          aiInsights.map((item, index) => <Row key={index} label={item.title} desc={item.desc} />)
        ) : insights ? (
          <>
            <Row label={category} desc={t('stats.insights.topCategory')} />
            <Row label={bestDay} desc={t('stats.insights.productiveDay')} />
            {insights.workStyle !== 'balanced' && (
              <Row label={t(`stats.insights.${insights.workStyle}`)} desc={t(`stats.insights.${insights.workStyle}Desc`)} />
            )}
          </>
        ) : (
          <Note>{t('stats.insights.noData')}</Note>
        )}
      </Section>

      {topFocus.length > 0 && (
        <Section title={t('stats.topFocusTasks')}>
          {topFocus.map((goal) => (
            <Row
              key={goal.id}
              label={goal.text}
              desc={new Date(`${goal.date.split('T')[0]}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })}
              right={<Text style={[styles.number, { color: d.ink }]}>{formatClock(goal.focusTime)}</Text>}
            />
          ))}
        </Section>
      )}

      <Section title={t('stats.achievements.title')}>
        {achievements.map(({ id, on, now }) => (
          <View key={id} accessible accessibilityLabel={`${t(`stats.achievements.${id}`)}. ${t(`stats.achievements.${id}Desc`)}`} accessibilityState={{ checked: on }}>
            <Row label={t(`stats.achievements.${id}`)} desc={t(`stats.achievements.${id}Desc`)} right={on ? <Check size={22} strokeWidth={3} color={d.ink} /> : <Text style={[styles.number, { color: d.sub }]}>{now}</Text>} />
          </View>
        ))}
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
  number: { fontFamily: font.bold, fontSize: type.body, fontVariant: ['tabular-nums'] },
  coach: { gap: space.m, marginBottom: space.s },
  comment: { fontFamily: font.regular, fontSize: type.body, lineHeight: 25 },
});
