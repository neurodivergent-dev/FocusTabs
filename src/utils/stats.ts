import { DailyCompletion, Goal, GoalCategory } from '../types/goal';

/** Average completion percentage of the most recent `days` recorded days, whatever order they come in. */
export const averageCompletionRate = (completions: DailyCompletion[], days: number): number => {
  const recent = [...completions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, days);
  if (recent.length === 0) return 0;
  return recent.reduce((sum, item) => sum + item.percentage, 0) / recent.length;
};

const key = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Days in a row with at least 70% of the goals done. Today only breaks nothing: it counts once it is reached. */
export const currentStreak = (completions: DailyCompletion[], today = new Date()): number => {
  const reached = new Set(completions.filter((c) => c.totalCount > 0 && c.percentage >= 70).map((c) => c.date));
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!reached.has(key(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (reached.has(key(day))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
};

/** The last seven calendar days, oldest first. Days without goals have a total of 0. */
export const lastSevenDays = (completions: DailyCompletion[], today = new Date()) =>
  Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
    const entry = completions.find((c) => c.date === key(date));
    return { date, completed: entry?.completedCount ?? 0, total: entry?.totalCount ?? 0 };
  });

export interface GoalInsights {
  topCategory: GoalCategory;
  /** 0 is Sunday */
  bestDay: number;
  workStyle: 'morning' | 'night' | 'balanced';
}

/** Patterns in the goals, or null while fewer than three are completed. */
export const goalInsights = (goals: Goal[]): GoalInsights | null => {
  const done = goals.filter((goal) => goal.completed);
  if (done.length < 3) return null;

  const categories: Record<string, number> = {};
  done.forEach(({ category }) => {
    categories[category] = (categories[category] || 0) + 1;
  });
  const topCategory = Object.entries(categories).reduce((a, b) => (a[1] > b[1] ? a : b))[0] as GoalCategory;

  const days = Array.from({ length: 7 }, () => ({ completed: 0, total: 0 }));
  goals.forEach((goal) => {
    const [year, month, day] = goal.date.split('T')[0].split('-').map(Number);
    const entry = days[new Date(year, month - 1, day).getDay()];
    entry.total++;
    if (goal.completed) entry.completed++;
  });
  let bestDay = 0;
  let best = -1;
  days.forEach(({ completed, total }, index) => {
    if (total > 0 && completed / total > best) {
      best = completed / total;
      bestDay = index;
    }
  });

  const hours = done.map((goal) => new Date(goal.updatedAt).getHours());
  const morning = hours.filter((hour) => hour >= 5 && hour < 14).length;
  const night = hours.filter((hour) => hour >= 18 || hour < 5).length;
  const workStyle = morning > done.length * 0.45 ? 'morning' : night > done.length * 0.45 ? 'night' : 'balanced';

  return { topCategory, bestDay, workStyle };
};
