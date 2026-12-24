import { Goal } from '../../types/goal';
import { dayKey, dayMarks, flapMonth, monthWeeks } from '../goals';
import { currentStreak, goalInsights, lastSevenDays } from '../stats';

const day = (date: string, completedCount: number, totalCount: number) => ({
  date, completedCount, totalCount, percentage: totalCount ? (completedCount / totalCount) * 100 : 0,
});

describe('month grid', () => {
  it('starts on Monday and covers the whole month', () => {
    const weeks = monthWeeks(new Date(2026, 11, 24));
    expect(dayKey(weeks[0][0])).toBe('2026-11-30');
    expect(dayKey(weeks[weeks.length - 1][6])).toBe('2027-01-03');
    expect(weeks).toHaveLength(5);
  });
  it('handles a month of exactly four weeks and one of six', () => {
    expect(monthWeeks(new Date(2027, 1, 1))).toHaveLength(4);
    expect(monthWeeks(new Date(2026, 7, 1))).toHaveLength(6);
  });
  it('writes the month for the flaps', () => {
    expect(flapMonth(new Date(2026, 11, 1), 'tr-TR')).toBe('ARA 2026');
    expect(flapMonth(new Date(2026, 11, 1), 'en')).toBe('DEC 2026');
  });
});

describe('dayMarks', () => {
  it('shows one tab per goal up to three', () => {
    expect(dayMarks()).toEqual([]);
    expect(dayMarks({ completed: 0, total: 0 })).toEqual([]);
    expect(dayMarks({ completed: 1, total: 2 })).toEqual([true, false]);
    expect(dayMarks({ completed: 3, total: 3 })).toEqual([true, true, true]);
  });
  it('fills all three only when a longer list is finished', () => {
    expect(dayMarks({ completed: 0, total: 8 })).toEqual([false, false, false]);
    expect(dayMarks({ completed: 1, total: 8 })).toEqual([true, false, false]);
    expect(dayMarks({ completed: 7, total: 8 })).toEqual([true, true, false]);
    expect(dayMarks({ completed: 8, total: 8 })).toEqual([true, true, true]);
  });
});

describe('streak and week', () => {
  const today = new Date(2026, 11, 24, 15);
  it('counts from yesterday while today is unfinished', () => {
    const days = [day('2026-12-24', 1, 3), day('2026-12-23', 3, 3), day('2026-12-22', 3, 4), day('2026-12-20', 3, 3)];
    expect(currentStreak(days, today)).toBe(2);
    expect(currentStreak([day('2026-12-24', 3, 3), ...days.slice(1)], today)).toBe(3);
  });
  it('is zero after a missed day and ignores days without goals', () => {
    expect(currentStreak([], today)).toBe(0);
    expect(currentStreak([day('2026-12-24', 0, 0), day('2026-12-23', 0, 3), day('2026-12-22', 3, 3)], today)).toBe(0);
  });
  it('lists seven calendar days, oldest first', () => {
    const week = lastSevenDays([day('2026-12-24', 2, 3), day('2026-12-17', 3, 3)], today);
    expect(week.map(({ date }) => dayKey(date))[0]).toBe('2026-12-18');
    expect(week[6]).toMatchObject({ completed: 2, total: 3 });
    expect(week[0]).toMatchObject({ completed: 0, total: 0 });
  });
});

describe('goalInsights', () => {
  const goal = (date: string, category: Goal['category'], completed: boolean, hour: number): Goal => ({
    id: `${date}${category}${hour}`, text: 'x', date, category, completed, focusTime: 0,
    createdAt: new Date(2026, 11, 1), updatedAt: new Date(2026, 11, 1, hour),
  });
  it('needs three completed goals', () => {
    expect(goalInsights([goal('2026-12-21', 'work', true, 9), goal('2026-12-21', 'work', false, 9)])).toBeNull();
  });
  it('finds category, best weekday and time of day', () => {
    expect(goalInsights([
      goal('2026-12-21', 'work', true, 9), goal('2026-12-21', 'work', false, 10),
      goal('2026-12-22', 'work', true, 8), goal('2026-12-22', 'health', true, 20),
    ])).toEqual({ topCategory: 'work', bestDay: 2, workStyle: 'morning' });
  });
});
