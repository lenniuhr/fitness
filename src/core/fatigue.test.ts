import { describe, expect, it } from 'vitest';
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
  return { id, exerciseId, pool: [exerciseId], repMin: 8, repMax: 12, sets: s };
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
  it('cuts at 0 and 3 set-equivalents', () => {
    expect(bucketFor(0)).toBe('fresh');
    expect(bucketFor(0.5)).toBe('pre');
    expect(bucketFor(2.99)).toBe('pre');
    expect(bucketFor(3)).toBe('fatigued');
  });
});

describe('pre-fatigue score', () => {
  it('catches curls after rows through the biceps secondary', () => {
    const w: Workout = { id: 'w', name: 'Back', startedAt: '2026-12-01T18:00:00.000Z', entries: [entry('a', 'row', sets(3, 0)), entry('b', 'curl', [])] };
    const r = preFatigue(w, w.entries[1], curl, byId, '2026-12-01T18:30:00.000Z');
    expect(r.score).toBe(1.5);
    expect(r.bucket).toBe('pre');
  });

  it('catches bench after pushdowns', () => {
    const w: Workout = { id: 'w', name: 'Push', startedAt: '2026-12-01T18:00:00.000Z', entries: [entry('a', 'pushdown', sets(4, 0)), entry('b', 'bench', [])] };
    expect(preFatigue(w, w.entries[1], bench, byId, '2026-12-01T18:30:00.000Z').score).toBe(2);
  });

  it('is fatigued after a similar chest press', () => {
    const w: Workout = { id: 'w', name: 'Chest', startedAt: '2026-12-01T18:00:00.000Z', entries: [entry('a', 'incline', sets(3, 0)), entry('b', 'bench', [])] };
    const r = preFatigue(w, w.entries[1], bench, byId, '2026-12-01T18:30:00.000Z');
    expect(r.score).toBe(4.5);
    expect(r.bucket).toBe('fatigued');
  });

  it('ignores warmup sets', () => {
    const w: Workout = { id: 'w', name: 'Back', startedAt: '2026-12-01T18:00:00.000Z', entries: [entry('a', 'row', sets(3, 0, true)), entry('b', 'curl', [])] };
    expect(preFatigue(w, w.entries[1], curl, byId, '2026-12-01T18:30:00.000Z').bucket).toBe('fresh');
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
    // Rows came after three curl sets: 3 × (curl biceps 1.0 · row biceps 0.5).
    expect(r.entries[0].fatigueScore).toBe(1.5);
  });
});
