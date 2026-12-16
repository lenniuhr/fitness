import { describe, expect, it } from 'vitest';
import { trainingBuff } from './buff';
import type { Workout } from './types';

// Local times, because a week starts on Monday where the user is. 7 Dec 2026 is a Monday.
const day = (d: number, hour = 18) => new Date(2026, 11, d, hour);
const workout = (d: Date, finished = true, sets = 1): Workout => ({
  id: d.toISOString(),
  name: 'W',
  startedAt: d.toISOString(),
  finishedAt: finished ? d.toISOString() : undefined,
  entries: [{ id: 'e', pool: [], sets: Array.from({ length: sets }, (_, i) => ({ id: `${i}`, weight: 1, reps: 1, warmup: false, loggedAt: d.toISOString() })) }],
});
/** `counts[0]` workouts in the week of 12 Oct 2026, `counts[1]` in the week after, and so on. The clocks change on 25 Oct. */
const weeks = (...counts: number[]) => counts.flatMap((n, week) => Array.from({ length: n }, (_, i) => workout(new Date(2026, 9, 12 + week * 7 + i, 18))));
/** Sunday evening of the n-th of these weeks. */
const sunday = (week: number) => new Date(2026, 9, 18 + week * 7, 23);

describe('training buff', () => {
  it('gains a step per week with enough workouts, up to five', () => {
    expect(trainingBuff(weeks(3, 4), sunday(2), 3).steps).toBe(2);
    expect(trainingBuff(weeks(3, 3, 3, 3, 3, 3, 3), sunday(7), 3).steps).toBe(5);
  });

  it('loses one step per week with too few, never below zero', () => {
    expect(trainingBuff(weeks(3, 3, 3, 2), sunday(4), 3).steps).toBe(2);
    expect(trainingBuff(weeks(3, 0, 0, 0, 3), sunday(5), 3).steps).toBe(1);
  });

  it('keeps losing while nothing is logged at all', () => {
    expect(trainingBuff(weeks(3, 3, 3), sunday(5), 3).steps).toBe(1);
  });

  it('never takes anything for the current week, and adds its step as soon as it is done', () => {
    expect(trainingBuff(weeks(3, 1), sunday(1), 3)).toEqual({ steps: 1, done: 1 });
    expect(trainingBuff(weeks(3, 3), sunday(1), 3)).toEqual({ steps: 2, done: 3 });
  });

  it('counts no further than the goal', () => {
    expect(trainingBuff(weeks(5), sunday(0), 3).done).toBe(3);
  });

  it('starts the week on Monday', () => {
    const list = [workout(day(11)), workout(day(12)), workout(day(13, 23))];
    expect(trainingBuff(list, day(13, 23), 3)).toEqual({ steps: 1, done: 3 });
    expect(trainingBuff(list, day(14, 1), 3)).toEqual({ steps: 1, done: 0 });
  });

  it('counts only finished workouts with sets, and none of a later week', () => {
    const list = [workout(day(7)), workout(day(8), false), workout(day(8), true, 0), workout(day(15))];
    expect(trainingBuff(list, day(9), 3)).toEqual({ steps: 0, done: 1 });
  });

  it('follows another goal for all weeks', () => {
    expect(trainingBuff(weeks(3, 4, 4), sunday(3), 3).steps).toBe(3);
    expect(trainingBuff(weeks(3, 4, 4), sunday(3), 4).steps).toBe(2);
  });

  it('is empty without any workout', () => {
    expect(trainingBuff([], day(9), 3)).toEqual({ steps: 0, done: 0 });
  });
});
