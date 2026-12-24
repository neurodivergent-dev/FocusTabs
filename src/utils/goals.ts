import { Goal } from '../types/goal';

export const dayKey = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Today's goals, oldest first, so a goal keeps its switch when another one is added. */
export const goalsOfDay = (goals: Goal[], day = dayKey()): Goal[] =>
  goals
    .filter((goal) => goal.date.split('T')[0] === day)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

/** What the clock shows: time left when the goal has a target, otherwise time spent. */
export const goalSeconds = ({ focusTime = 0, targetTime }: Pick<Goal, 'focusTime' | 'targetTime'>): number =>
  targetTime ? Math.max(0, targetTime - focusTime) : focusTime;

/** 65 → "01:05", 3665 → "1:01:05" */
export const formatClock = (seconds: number): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
};

const MONTHS = {
  tr: ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

/** "24 ARA": always two digits and three letters, so the leaves never move. */
export const flapDate = (date: Date, language: string): string =>
  `${String(date.getDate()).padStart(2, '0')} ${(language.startsWith('tr') ? MONTHS.tr : MONTHS.en)[date.getMonth()]}`;

/** "ARA 2026" */
export const flapMonth = (date: Date, language: string): string =>
  `${(language.startsWith('tr') ? MONTHS.tr : MONTHS.en)[date.getMonth()]} ${date.getFullYear()}`;

/** Full weeks from Monday that cover the month of `date`. */
export const monthWeeks = (date: Date): Date[][] => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = Math.ceil((offset + new Date(year, month + 1, 0).getDate()) / 7);
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => new Date(year, month, 1 - offset + week * 7 + day))
  );
};

/** At most three tabs. With more goals than tabs, all are filled only when every goal is done. */
export const dayMarks = (count?: { completed: number; total: number }): boolean[] => {
  if (!count || count.total <= 0) return [];
  const { completed, total } = count;
  const tabs = Math.min(3, total);
  let filled = Math.min(completed, tabs);
  if (total > 3 && completed < total) filled = completed === 0 ? 0 : Math.min(2, Math.max(1, Math.round((completed / total) * 3)));
  return Array.from({ length: tabs }, (_, index) => index < filled);
};
