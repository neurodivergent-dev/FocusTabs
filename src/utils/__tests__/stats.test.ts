import { averageCompletionRate } from '../stats';

const day = (date: string, percentage: number) => ({ date, percentage, completedCount: 0, totalCount: 3 });

describe('averageCompletionRate', () => {
  it('uses the most recent days, although the database returns the oldest first', () => {
    const data = [day('2026-12-01', 0), day('2026-12-02', 0), day('2026-12-20', 100), day('2026-12-21', 50)];
    expect(averageCompletionRate(data, 2)).toBe(75);
  });

  it('averages the days there are when the history is short', () => {
    expect(averageCompletionRate([day('2026-12-21', 40)], 7)).toBe(40);
    expect(averageCompletionRate([], 7)).toBe(0);
  });
});
