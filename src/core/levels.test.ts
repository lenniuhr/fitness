import { describe, expect, it } from 'vitest';
import { WEEK } from './clock';
import {
  STANDARDS,
  allAnchorStatuses,
  anchorStatus,
  epley,
  kgToNextLevel,
  levelFromLoad,
  rankIndex,
  tierLoads,
  uberLevel,
} from './levels';
import type { BodyweightEntry, Exercise, Workout } from './types';

const bw88: BodyweightEntry[] = [{ id: 'b', date: '2026-11-27T08:00:00.000Z', kg: 88 }];
const bench: Exercise = { id: 'bench', name: 'Bench', primary: 'chest', secondary: [], loadType: 'barbell', anchor: 'chest', createdAt: '' };
const pullup: Exercise = { id: 'pullup', name: 'Pull-up', primary: 'lats', secondary: [], loadType: 'bodyweight', anchor: 'lats', createdAt: '' };

function w(id: string, iso: string, exerciseId: string, sets: [number, number, boolean?][]): Workout {
  return {
    id,
    name: id,
    startedAt: iso,
    finishedAt: iso,
    entries: [
      {
        id: `${id}-e`,
        exerciseId,
        pool: [exerciseId],
        sets: sets.map(([weight, reps, warmup], i) => ({ id: `${id}-${i}`, weight, reps, warmup: !!warmup, loggedAt: iso })),
      },
    ],
  };
}

describe('Epley', () => {
  it('estimates the one-rep max', () => {
    expect(epley(80, 11)).toBeCloseTo(109.33, 2);
    expect(epley(100, 0)).toBe(100);
  });
});

describe('standards interpolation', () => {
  it('interpolates between the 85 and 90 kg rows', () => {
    const t = tierLoads(STANDARDS.anchors.chest, 88);
    expect(t[0]).toBe(20); // empty bar
    expect(t[3]).toBeCloseTo(107, 5); // intermediate
    expect(t[4]).toBeCloseTo(134.2, 5); // advanced, the spec's "134 kg"
  });

  it('adds bodyweight for pull-ups', () => {
    const t = tierLoads(STANDARDS.anchors.lats, 88);
    expect(t[1]).toBeCloseTo(86, 5); // beginner: -2 kg assistance
    expect(t[3]).toBeCloseTo(88 + 34.6, 5);
  });

  it('clamps outside the table', () => {
    expect(tierLoads(STANDARDS.anchors.chest, 40)[1]).toBe(27);
    expect(tierLoads(STANDARDS.anchors.chest, 200)[1]).toBe(104);
  });
});

describe('level scale', () => {
  const tiers = [20, 63, 83, 107, 134.2, 162.2];
  it('is linear from level 0 to 2', () => {
    expect(levelFromLoad(20, tiers)).toBe(0);
    expect(levelFromLoad(41.5, tiers)).toBeCloseTo(1, 5);
    expect(levelFromLoad(10, tiers)).toBe(0);
  });
  it('hits each tier on its even level', () => {
    expect(levelFromLoad(63, tiers)).toBeCloseTo(2, 5);
    expect(levelFromLoad(107, tiers)).toBeCloseTo(6, 5);
    expect(levelFromLoad(162.2, tiers)).toBe(10);
  });
  it('puts odd levels at the geometric mean of their tiers', () => {
    expect(levelFromLoad(Math.sqrt(107 * 134.2), tiers)).toBeCloseTo(7, 5);
  });
  it('caps at elite', () => {
    expect(levelFromLoad(400, tiers)).toBe(10);
  });
});

describe('ranks', () => {
  it('steps up the emblem every second level', () => {
    expect(rankIndex(0)).toBe(0);
    expect(rankIndex(5.96)).toBe(2);
    expect(rankIndex(9.99)).toBe(4);
    expect(rankIndex(10)).toBe(5);
  });
});

describe('anchor status', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');

  it('rates bench 80 × 11 at 88 kg as about 6.2 (6.19)', () => {
    const st = anchorStatus('chest', bench, [w('a', '2026-12-08T18:00:00.000Z', 'bench', [[80, 11]])], bw88, now);
    expect(st.level).toBeCloseTo(6.19, 2);
    expect(st.rated).toBe(true);
    expect(st.stale).toBe(false);
  });

  it('ignores warmups and sets above 12 reps', () => {
    const st = anchorStatus('chest', bench, [w('a', '2026-12-08T18:00:00.000Z', 'bench', [[100, 5, true], [70, 15], [60, 12]])], bw88, now);
    expect(st.best?.weight).toBe(60);
    expect(st.best?.reps).toBe(12);
  });

  it('counts bodyweight plus added weight for pull-ups', () => {
    const st = anchorStatus('lats', pullup, [w('a', '2026-12-08T18:00:00.000Z', 'pullup', [[0, 11]])], bw88, now);
    expect(st.best?.load).toBe(88);
    expect(st.best?.e1rm).toBeCloseTo(120.27, 2);
  });

  it('takes the best set of the 8 weeks up to the most recent session', () => {
    const workouts = [
      w('old', '2026-09-01T18:00:00.000Z', 'bench', [[100, 10]]), // more than 8 weeks before the last session
      w('mid', '2026-11-01T18:00:00.000Z', 'bench', [[85, 10]]),
      w('new', '2026-12-08T18:00:00.000Z', 'bench', [[70, 10]]),
    ];
    const st = anchorStatus('chest', bench, workouts, bw88, now);
    expect(st.best?.workoutId).toBe('mid');
  });

  it('keeps the level once stale instead of dropping to 0', () => {
    const workouts = [w('a', '2026-10-16T18:00:00.000Z', 'bench', [[80, 11]])];
    const later = new Date(Date.parse('2026-10-16T18:00:00.000Z') + 9 * WEEK);
    const st = anchorStatus('chest', bench, workouts, bw88, later);
    expect(st.stale).toBe(true);
    expect(st.level).toBeCloseTo(6.19, 2);
  });

  it('is not stale at exactly 8 weeks', () => {
    const workouts = [w('a', '2026-10-16T18:00:00.000Z', 'bench', [[80, 11]])];
    const at = new Date(Date.parse('2026-10-16T18:00:00.000Z') + 8 * WEEK);
    expect(anchorStatus('chest', bench, workouts, bw88, at).stale).toBe(false);
  });

  it('decays one level per further 8 weeks when decay is applied (v2)', () => {
    const workouts = [w('a', '2026-10-16T18:00:00.000Z', 'bench', [[80, 11]])];
    const at = new Date(Date.parse('2026-10-16T18:00:00.000Z') + 16 * WEEK);
    const st = anchorStatus('chest', bench, workouts, bw88, at, { applyDecay: true });
    expect(st.level).toBeCloseTo(5.19, 2);
    const far = anchorStatus('chest', bench, workouts, bw88, new Date(at.getTime() + 100 * WEEK), { applyDecay: true });
    expect(far.level).toBe(0);
  });

  it('ignores sets logged after now, so jumping the clock back hides them', () => {
    const st = anchorStatus('chest', bench, [w('a', '2026-12-20T18:00:00.000Z', 'bench', [[80, 11]])], bw88, now);
    expect(st.rated).toBe(false);
  });
});

describe('distance to the next level', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  const benched = (weight: number, reps: number) =>
    anchorStatus('chest', bench, [w('a', '2026-12-08T18:00:00.000Z', 'bench', [[weight, reps]])], bw88, now);

  it('is the e1RM still missing to the next whole level, in kg rounded up', () => {
    // 80 × 11 is an e1RM of 109.33 kg, level 6.2. Level 7 is the geometric mean of 107 and 134.2 kg.
    expect(kgToNextLevel(benched(80, 11))).toBe(11);
    // 125 × 1 is an e1RM of 129.17 kg, level 7.7. Level 8 starts at 134.2 kg.
    expect(kgToNextLevel(benched(125, 1))).toBe(6);
  });

  it('never reads 0 kg while the level is not reached', () => {
    // 129.8 × 1 is an e1RM of 134.13 kg, 0.07 kg short of level 8.
    expect(kgToNextLevel(benched(129.8, 1))).toBe(1);
  });

  it('follows the straight line below level 2', () => {
    // 30 × 1 is an e1RM of 31 kg. Level 1 is halfway between the empty bar and 63 kg.
    expect(kgToNextLevel(benched(30, 1))).toBe(11);
  });

  it('counts the whole load for pull-ups, bodyweight included', () => {
    const st = anchorStatus('lats', pullup, [w('a', '2026-12-08T18:00:00.000Z', 'pullup', [[0, 11]])], bw88, now);
    // e1RM 120.27 kg against the 122.6 kg (bodyweight + 34.6) of level 6.
    expect(kgToNextLevel(st)).toBe(3);
  });

  it('is nothing at level 10 and for unrated anchors', () => {
    expect(kgToNextLevel(benched(170, 1))).toBeUndefined();
    expect(kgToNextLevel(anchorStatus('chest', bench, [], bw88, now))).toBeUndefined();
  });
});

describe('über ring', () => {
  it('averages all eight anchors, unrated ones counting as 0', () => {
    const now = new Date('2026-12-11T12:00:00.000Z');
    const statuses = allAnchorStatuses([bench], [w('a', '2026-12-08T18:00:00.000Z', 'bench', [[80, 11]])], bw88, now);
    expect(statuses).toHaveLength(8);
    expect(uberLevel(statuses)).toBeCloseTo(6.19 / 8, 2);
  });
});
