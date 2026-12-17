import { describe, expect, it } from 'vitest';
import type { Workout } from './types';
import { weeklyMinutes } from './weeks';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const workout = (start: Date, minutes?: number): Workout =>
  ({ id: String(+start), name: '', entries: [], startedAt: start.toISOString(), finishedAt: minutes === undefined ? undefined : new Date(+start + minutes * 60_000).toISOString() }) as Workout;

describe('workout time per week', () => {
  // A Thursday.
  const now = at(2026, 12, 17);

  it('adds up each week from Monday to Sunday, oldest first, with empty weeks in between', () => {
    const list = [workout(at(2026, 12, 14, 0, 0), 60), workout(at(2026, 12, 16), 45), workout(at(2026, 12, 6, 23, 0), 30)];
    expect(weeklyMinutes(list, now, 3)).toEqual([
      { start: at(2026, 11, 30, 0), minutes: 30 },
      { start: at(2026, 12, 7, 0), minutes: 0 },
      { start: at(2026, 12, 14, 0), minutes: 105 },
    ]);
  });

  it('leaves out the running workout and everything before the first week', () => {
    expect(weeklyMinutes([workout(at(2026, 12, 15)), workout(at(2026, 12, 13), 50)], now, 1)).toEqual([{ start: at(2026, 12, 14, 0), minutes: 0 }]);
  });

  it('starts every week on a Monday at midnight, also across the clock change', () => {
    const weeks = weeklyMinutes([workout(at(2026, 10, 25, 20, 0), 60)], at(2026, 10, 28), 3);
    expect(weeks.map((w) => [w.start.getDay(), w.start.getHours(), w.minutes])).toEqual([
      [1, 0, 0],
      [1, 0, 60],
      [1, 0, 0],
    ]);
  });
});
