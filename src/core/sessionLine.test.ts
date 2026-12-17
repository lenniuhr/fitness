import { describe, expect, it } from 'vitest';
import { sessionLine } from './sessionLine';

const sets = (...list: [weight: number, reps: number][]) => list.map(([weight, reps], i) => ({ id: `s${i}`, weight, reps, loggedAt: '' }));

describe('a session in one line', () => {
  it('names a shared weight once, with the reps of every set', () => {
    expect(sessionLine(sets([77.5, 11], [77.5, 9]))).toEqual({
      weight: 77.5,
      sets: [
        { reps: 11, lighter: false },
        { reps: 9, lighter: false },
      ],
    });
  });

  it('names the heaviest weight and marks the lighter sets, in the order they were done', () => {
    const line = sessionLine(sets([77.5, 9], [80, 8], [75, 10]));
    expect(line.weight).toBe(80);
    expect(line.sets.map((s) => [s.reps, s.lighter])).toEqual([
      [9, true],
      [8, false],
      [10, true],
    ]);
  });

  it('takes the set with the least help as the heaviest of an assisted lift', () => {
    expect(sessionLine(sets([-20, 8], [-10, 5])).weight).toBe(-10);
  });
});
