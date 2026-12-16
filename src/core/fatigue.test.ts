import { describe, expect, it } from 'vitest';
import { seedExercises } from '../data/seedExercises';
import { bucketFor, dot, muscleVector, preFatigue, recomputeFatigue } from './fatigue';
import type { Entry, Exercise, MuscleId, SetLog, Workout } from './types';

function ex(id: string, primary: MuscleId, secondary: MuscleId[] = []): Exercise {
  return { id, name: id, primary, secondary, loadType: 'machine', createdAt: '2026-01-01T00:00:00.000Z' };
}
function sets(n: number, startMinute: number, warmup = false): SetLog[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `s${startMinute}-${i}`,
    weight: 50,
    reps: 10,
    warmup,
    loggedAt: `2026-12-01T18:${String(startMinute + i).padStart(2, '0')}:00.000Z`,
  }));
}
function entry(id: string, exerciseId: string, s: SetLog[]): Entry {
  return { id, exerciseId, pool: [exerciseId], sets: s };
}

const row = ex('row', 'upperBack', ['lats', 'biceps']);
const curl = ex('curl', 'biceps', ['forearms']);
const pushdown = ex('pushdown', 'triceps');
const bench = ex('bench', 'chest', ['triceps', 'shoulders']);
const incline = ex('incline', 'chest', ['shoulders', 'triceps']);
const squat = ex('squat', 'quads', ['glutes']);
const byId = new Map([row, curl, pushdown, bench, incline, squat].map((e) => [e.id, e]));

describe('muscle vectors', () => {
  it('weights the primary 1.0 and each secondary 0.5', () => {
    expect(muscleVector(row)).toEqual({ upperBack: 1, lats: 0.5, biceps: 0.5 });
  });
  it('dot product of disjoint vectors is zero', () => {
    expect(dot(muscleVector(squat), muscleVector(bench))).toBe(0);
  });
});

describe('fatigue buckets', () => {
  it('is full below half an exercise and low from one and a half on', () => {
    expect(bucketFor(0)).toBe('fresh');
    expect(bucketFor(0.25)).toBe('fresh');
    expect(bucketFor(0.5)).toBe('pre');
    expect(bucketFor(1.25)).toBe('pre');
    expect(bucketFor(1.5)).toBe('fatigued');
  });
});

describe('pre-fatigue score', () => {
  const at = '2026-12-01T18:30:00.000Z';
  const after = (done: Entry[], next: Exercise) => {
    const e = entry('next', next.id, []);
    return preFatigue({ id: 'w', name: 'W', startedAt: '2026-12-01T18:00:00.000Z', entries: [...done, e] }, e, next, byId, at);
  };

  it('counts half an exercise when it only trained the muscle as a helper', () => {
    expect(after([entry('a', 'row', sets(3, 0))], curl)).toEqual({ score: 0.5, bucket: 'pre' });
    expect(after([entry('a', 'pushdown', sets(4, 0))], bench)).toEqual({ score: 0.5, bucket: 'pre' });
  });

  it('counts a similar exercise once, however many muscles they share', () => {
    expect(after([entry('a', 'incline', sets(3, 0))], bench)).toEqual({ score: 1, bucket: 'pre' });
  });

  it('gives the same score after two sets as after five', () => {
    expect(after([entry('a', 'row', sets(2, 0))], curl)).toEqual(after([entry('a', 'row', sets(5, 0))], curl));
  });

  it('ignores exercises with warmup sets only', () => {
    expect(after([entry('a', 'row', sets(3, 0, true))], curl).bucket).toBe('fresh');
  });

  it('scores an entry at its first set, so later sets and list order do not matter', () => {
    // Curls done first (18:00), rows after (18:10): the curls were fresh even
    // though the rows sit above them in the list.
    const w: Workout = {
      id: 'w',
      name: 'Back',
      startedAt: '2026-12-01T18:00:00.000Z',
      entries: [entry('a', 'row', sets(3, 10)), entry('b', 'curl', sets(3, 0))],
    };
    const r = recomputeFatigue(w, byId);
    expect(r.entries[1].fatigueBucket).toBe('fresh');
    expect(r.entries[0].fatigueScore).toBe(0.5);
  });

  it('rates a back and triceps day by what came before', () => {
    const library = new Map(seedExercises('').map((e) => [e.id, e]));
    const ids = ['ex-pull-up', 'ex-tbar-row', 'ex-pulldown-wide', 'ex-bar-pushdown', 'ex-overhead-ext-cable'];
    const w: Workout = { id: 'w', name: 'Back', startedAt: '2026-12-01T18:00:00.000Z', entries: ids.map((id, i) => entry(id, id, sets(3, i * 10))) };
    expect(recomputeFatigue(w, library).entries.map((e) => e.fatigueBucket)).toEqual(['fresh', 'pre', 'fatigued', 'fresh', 'pre']);
  });

  it('rates helpers low after three exercises, or two that also share another muscle', () => {
    const library = new Map(seedExercises('').map((e) => [e.id, e]));
    const last = (ids: string[]) => {
      const w: Workout = { id: 'w', name: 'W', startedAt: '2026-12-01T18:00:00.000Z', entries: ids.map((id, i) => entry(id, id, sets(3, i * 10))) };
      return recomputeFatigue(w, library).entries.at(-1)!.fatigueBucket;
    };
    expect(last(['ex-pull-up', 'ex-tbar-row', 'ex-ez-curl'])).toBe('pre');
    expect(last(['ex-pull-up', 'ex-tbar-row', 'ex-pulldown-wide', 'ex-ez-curl'])).toBe('fatigued');
    expect(last(['ex-bench-press', 'ex-incline-db-press', 'ex-db-shoulder-press'])).toBe('fatigued');
  });

  it('keeps face pulls fresh after a shoulder press', () => {
    const library = new Map(seedExercises('').map((e) => [e.id, e]));
    const ids = ['ex-db-shoulder-press', 'ex-face-pull'];
    const w: Workout = { id: 'w', name: 'Push', startedAt: '2026-12-01T18:00:00.000Z', entries: ids.map((id, i) => entry(id, id, sets(3, i * 10))) };
    expect(recomputeFatigue(w, library).entries[1].fatigueBucket).toBe('fresh');
  });
});
