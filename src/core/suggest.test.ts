import { describe, expect, it } from 'vitest';
import { basisOf, bestPerSet, compareSet, DEFAULT_REPS, findLastTimes, prefillRows, sessionsOf } from './suggest';
import type { Bucket, SetLog, Workout } from './types';

function s(weight: number, reps: number, at: string, warmup = false): SetLog {
  return { id: `${at}-${weight}-${reps}`, weight, reps, warmup, loggedAt: at };
}
function workout(id: string, day: string, bucket: Bucket, sets: [number, number, boolean?][]): Workout {
  return {
    id,
    name: id,
    startedAt: `${day}T17:00:00.000Z`,
    finishedAt: `${day}T18:00:00.000Z`,
    entries: [
      {
        id: `${id}-e`,
        exerciseId: 'bench',
        pool: ['bench'],
        fatigueBucket: bucket,
        fatigueScore: bucket === 'fresh' ? 0 : 1,
        sets: sets.map(([w, r, wu], i) => s(w, r, `${day}T17:${10 + i}:00.000Z`, wu)),
      },
    ],
  };
}

const history = [
  workout('mon', '2026-12-01', 'fresh', [[40, 10, true], [80, 11], [80, 9], [80, 8]]),
  workout('thu', '2026-12-04', 'pre', [[75, 10], [75, 9]]),
];

describe('last time', () => {
  it('prefers the same fatigue bucket', () => {
    const last = findLastTimes(history, 'bench', 'fresh', '2026-12-08T00:00:00.000Z');
    expect(last.sameBucket?.workoutId).toBe('mon');
    expect(last.anywhere?.workoutId).toBe('thu');
    expect(basisOf(last)?.workoutId).toBe('mon');
  });

  it('falls back to the most recent session in any bucket', () => {
    const last = findLastTimes(history, 'bench', 'fatigued', '2026-12-08T00:00:00.000Z');
    expect(last.sameBucket).toBeUndefined();
    expect(basisOf(last)?.workoutId).toBe('thu');
  });

  it('skips the running workout and anything later', () => {
    const last = findLastTimes(history, 'bench', 'pre', '2026-12-08T00:00:00.000Z', 'thu');
    expect(last.anywhere?.workoutId).toBe('mon');
    expect(findLastTimes(history, 'bench', 'fresh', '2026-12-01T00:00:00.000Z').anywhere).toBeUndefined();
  });
});

describe('order of sets', () => {
  it('is the order in the list, not the order they were ticked in', () => {
    const w = workout('mon', '2026-12-01', 'fresh', [[80, 11], [80, 9]]);
    // The first set was unticked and ticked again after the second one.
    w.entries[0].sets[0].loggedAt = '2026-12-01T17:30:00.000Z';
    expect(sessionsOf([w], 'bench', '2026-12-08T00:00:00.000Z')[0].sets.map((x) => x.reps)).toEqual([11, 9]);
  });
});

describe('prefill', () => {
  it('copies last time including warmups, so repeating costs one tap per set', () => {
    const rows = prefillRows(basisOf(findLastTimes(history, 'bench', 'fresh', '2026-12-08T00:00:00.000Z')));
    expect(rows).toEqual([
      { weight: 40, reps: 10, warmup: true },
      { weight: 80, reps: 11, warmup: false },
      { weight: 80, reps: 9, warmup: false },
      { weight: 80, reps: 8, warmup: false },
    ]);
  });

  it('offers three empty rows without history', () => {
    expect(prefillRows(undefined)).toHaveLength(3);
    expect(prefillRows(undefined)[0]).toEqual({ weight: 0, reps: DEFAULT_REPS, warmup: false });
  });
});

describe('previous: the best of each set', () => {
  const sessions = (...w: Workout[]) => sessionsOf(w, 'bench', '2026-12-08T00:00:00.000Z');
  const numbers = (sets: SetLog[]) => sets.map((x) => [x.weight, x.reps]);

  it('takes the best of every set position on its own, not one best session', () => {
    const refs = sessions(workout('a', '2026-12-01', 'fresh', [[40, 10, true], [80, 11], [80, 8]]), workout('b', '2026-12-04', 'fresh', [[80, 10], [80, 9]]));
    expect(numbers(bestPerSet(refs, 'fresh'))).toEqual([[80, 11], [80, 9]]);
  });

  it('looks at the same fatigue state and falls back to any state per set', () => {
    const refs = sessions(workout('a', '2026-12-01', 'fresh', [[80, 11], [80, 9], [80, 8]]), workout('b', '2026-12-04', 'fatigued', [[75, 10], [75, 9]]));
    expect(numbers(bestPerSet(refs, 'fatigued'))).toEqual([[75, 10], [75, 9], [80, 8]]);
  });

  it('forgets sets older than 8 weeks before the most recent session', () => {
    const refs = sessions(workout('old', '2026-09-01', 'fresh', [[100, 10]]), workout('new', '2026-12-01', 'fresh', [[80, 11]]));
    expect(numbers(bestPerSet(refs, 'fresh'))).toEqual([[80, 11]]);
    // After a long break the window hangs off the last session, so it is never empty.
    expect(numbers(bestPerSet(sessions(workout('old', '2026-03-01', 'fresh', [[100, 10]])), 'fresh'))).toEqual([[100, 10]]);
  });

  it('is empty without history', () => {
    expect(bestPerSet([], 'fresh')).toEqual([]);
  });
});

describe('comparing two sets', () => {
  it('calls more weight or more reps better', () => {
    expect(compareSet({ weight: 80, reps: 12 }, { weight: 80, reps: 11 })).toBe('better');
    expect(compareSet({ weight: 80, reps: 11 }, { weight: 80, reps: 11 })).toBe('same');
    expect(compareSet({ weight: 80, reps: 10 }, { weight: 80, reps: 11 })).toBe('worse');
    expect(compareSet({ weight: 85, reps: 10 }, { weight: 80, reps: 11 })).toBe('better');
    expect(compareSet({ weight: 80, reps: 10 }, undefined)).toBe('new');
  });

  it('judges a trade of weight against reps by estimated strength, in both directions', () => {
    expect(compareSet({ weight: 77.5, reps: 12 }, { weight: 80, reps: 8 })).toBe('better');
    expect(compareSet({ weight: 80, reps: 8 }, { weight: 77.5, reps: 12 })).toBe('worse');
    // Pull-ups at 88 kg: 5 kg more for 5 reps less is a step back once the body counts.
    expect(compareSet({ weight: 5, reps: 6 }, { weight: 0, reps: 11 }, 88)).toBe('worse');
  });
});
