import { DailyCompletion } from '../types/goal';

/** Average completion percentage of the most recent `days` recorded days, whatever order they come in. */
export const averageCompletionRate = (completions: DailyCompletion[], days: number): number => {
  const recent = [...completions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, days);
  if (recent.length === 0) return 0;
  return recent.reduce((sum, item) => sum + item.percentage, 0) / recent.length;
};
