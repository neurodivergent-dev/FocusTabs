import { Goal } from '../../types/goal';
import { flapDate, formatClock, goalSeconds, goalsOfDay } from '../goals';

const goal = (id: string, minute: number, date = '2026-12-24') =>
  ({ id, date, createdAt: new Date(2026, 11, 24, 9, minute) }) as Goal;

describe('goals', () => {
  it('keeps each goal on its switch when a newer one is stored first', () => {
    const stored = [goal('c', 3), goal('b', 2), goal('old', 1, '2026-12-23'), goal('a', 1)];
    expect(goalsOfDay(stored, '2026-12-24').map((g) => g.id)).toEqual(['a', 'b', 'c']);
  });

  it('formats the clock with and without hours', () => {
    expect([0, 65, 3599, 3665].map(formatClock)).toEqual(['00:00', '01:05', '59:59', '1:01:05']);
  });

  it('counts down only when there is a target', () => {
    expect(goalSeconds({ focusTime: 40 })).toBe(40);
    expect(goalSeconds({ focusTime: 40, targetTime: 60 })).toBe(20);
    expect(goalSeconds({ focusTime: 90, targetTime: 60 })).toBe(0);
  });

  it('writes every date with two digits and three letters', () => {
    expect(flapDate(new Date(2026, 1, 3), 'tr')).toBe('03 ŞUB');
    for (let month = 0; month < 12; month++) {
      for (const language of ['tr', 'en-US']) expect(flapDate(new Date(2026, month, 9), language)).toHaveLength(6);
    }
  });
});
