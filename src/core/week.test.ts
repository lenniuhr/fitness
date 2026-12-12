import { describe, expect, it } from 'vitest';
import { startOfWeek, workoutsThisWeek } from './week';
import type { Workout } from './types';

function w(id: string, start: Date, finished = true, withSets = true): Workout {
  return {
    id,
    name: id,
    startedAt: start.toISOString(),
    finishedAt: finished ? start.toISOString() : undefined,
    entries: withSets ? [{ id: 'e', exerciseId: 'x', pool: ['x'], repMin: 8, repMax: 12, sets: [{ id: 's', weight: 1, reps: 1, warmup: false, loggedAt: start.toISOString() }] }] : [],
  };
}

describe('week', () => {
  it('starts on Monday at local midnight', () => {
    // Local dates on purpose: the counter resets on the user's Monday.
    const sunday = new Date(2026, 11, 13, 20, 0);
    const monday = startOfWeek(sunday);
    expect(monday.getDay()).toBe(1);
    expect(monday.getDate()).toBe(7);
    expect(monday.getHours()).toBe(0);
    expect(startOfWeek(new Date(2026, 11, 7, 0, 0)).getDate()).toBe(7);
  });

  it('counts finished workouts with sets started this week', () => {
    const now = new Date(2026, 11, 10, 12, 0); // Thursday
    const workouts = [
      w('lastSunday', new Date(2026, 11, 6, 18, 0)),
      w('mon', new Date(2026, 11, 7, 18, 0)),
      w('wed', new Date(2026, 11, 9, 18, 0)),
      w('running', new Date(2026, 11, 10, 11, 0), false),
      w('empty', new Date(2026, 11, 10, 9, 0), true, false),
    ];
    expect(workoutsThisWeek(workouts, now)).toBe(2);
  });
});
