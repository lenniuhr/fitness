import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Workout } from '../core/types';

// The store reads the address bar once when it is loaded.
vi.hoisted(() => vi.stubGlobal('location', { search: '' }));

import { addRow, nextRow, openSets, patchRow, removeRow, rowsOf, toggleRow } from './setRows';
import { activeWorkout, exercises, workouts } from './store';
import { finishWorkout, moveEntry } from './workout';

const ex = (id: string, primary: Exercise['primary'], secondary: Exercise['secondary'] = []): Exercise => ({ id, name: id, primary, secondary, loadType: 'machine', createdAt: '' });

let run = 0;
beforeEach(() => {
  // New ids each time, because the rows are kept per entry outside the workout.
  run++;
  exercises.value = [ex('row', 'upperBack', ['biceps']), ex('curl', 'biceps')];
  workouts.value = [
    {
      id: `w${run}`,
      name: 'Back',
      startedAt: '2026-12-11T10:00:00.000Z',
      entries: ['row', 'curl'].map((id) => ({ id: `${id}${run}`, pool: [id], exerciseId: id, sets: [] })),
    },
  ];
});
const now = (): Workout => activeWorkout.value!;
const rows = (i: number) => rowsOf(now(), now().entries[i]);
const tick = (i: number, n: number) => {
  vi.setSystemTime(Date.now() + 1000);
  toggleRow(now().entries[i].id, rows(i)[n].key);
};
const type = (i: number, n: number, weight: number) => patchRow(now().entries[i].id, rows(i)[n].key, { weight });

describe('set rows of the running workout', () => {
  it('keeps a set in its place when it is unticked and ticked again', () => {
    [10, 20, 30].forEach((kg, n) => type(0, n, kg));
    [0, 1, 2].forEach((n) => tick(0, n));
    tick(0, 0);
    expect(now().entries[0].sets.map((s) => s.weight)).toEqual([20, 30]);
    tick(0, 0);
    expect(now().entries[0].sets.map((s) => s.weight)).toEqual([10, 20, 30]);
    expect(rows(0).map((r) => r.weight)).toEqual([10, 20, 30]);
  });

  it('keeps typed numbers when a set is unticked', () => {
    tick(0, 0);
    type(0, 0, 55);
    tick(0, 0);
    expect(rows(0)[0]).toMatchObject({ weight: 55, setId: undefined });
  });

  it('copies the last row when one is added, and removes a ticked one with its set', () => {
    type(0, 2, 40);
    addRow(now().entries[0].id);
    expect(rows(0).map((r) => r.weight)).toEqual([0, 0, 40, 40]);
    tick(0, 3);
    removeRow(now().entries[0].id, rows(0)[3].key);
    expect(rows(0)).toHaveLength(3);
    expect(now().entries[0].sets).toEqual([]);
  });
});

describe('a workout from before warmups were dropped', () => {
  beforeEach(() => {
    const [w] = workouts.value;
    const warmup = { id: 'old', weight: 20, reps: 10, warmup: true, loggedAt: '2026-12-11T10:01:00.000Z' };
    workouts.value = [{ ...w, entries: w.entries.map((e, i) => (i === 0 ? { ...e, sets: [warmup] } : e)) }];
  });

  it('shows only the real sets, and all of them', () => {
    expect(rows(0).map((r) => r.setId)).toEqual([undefined, undefined, undefined]);
  });

  it('puts a set that is ticked late where its row is', () => {
    [10, 20, 30].forEach((kg, n) => type(0, n, kg));
    [0, 2, 1].forEach((n) => tick(0, n));
    expect(now().entries[0].sets.filter((s) => !s.warmup).map((s) => s.weight)).toEqual([10, 20, 30]);
    expect(rows(0).map((r) => r.weight)).toEqual([10, 20, 30]);
  });
});

describe('the next set', () => {
  const next = () => {
    const n = nextRow(now());
    return n && [now().entries.findIndex((e) => e.id === n.entryId), rowsOf(now(), now().entries.find((e) => e.id === n.entryId)!).findIndex((r) => r.key === n.key)];
  };

  it('is the first open set of the exercise being done', () => {
    expect(next()).toEqual([0, 0]);
    tick(0, 0);
    expect(next()).toEqual([0, 1]);
    tick(1, 0);
    expect(next()).toEqual([1, 1]);
  });

  it('moves on to the next exercise when all sets are ticked, and back to skipped ones at the end', () => {
    [0, 1, 2].forEach((n) => tick(0, n));
    expect(next()).toEqual([1, 0]);
    tick(0, 1);
    [0, 1, 2].forEach((n) => tick(1, n));
    expect(next()).toEqual([0, 1]);
    tick(0, 1);
    expect(next()).toBeUndefined();
  });
});

describe('finishing', () => {
  it('counts the sets that are still open', () => {
    expect(openSets(now())).toBe(6);
    tick(0, 0);
    expect(openSets(now())).toBe(5);
  });

  it('saves the battery by the order of the exercises that were really done', () => {
    // Curls ticked before the rows above them.
    tick(1, 0);
    tick(0, 0);
    expect(finishWorkout()!.entries.map((e) => e.fatigueBucket)).toEqual(['fresh', 'pre']);
  });

  it('saves a full battery when the exercise above was left out', () => {
    tick(1, 0);
    expect(now().entries[1].fatigueBucket).toBe('pre');
    expect(finishWorkout()!.entries.map((e) => e.fatigueBucket)).toEqual(['fresh']);
  });

  it('takes the battery again when the exercises are reordered', () => {
    tick(1, 0);
    moveEntry(1, 0);
    expect(now().entries[0].fatigueBucket).toBe('fresh');
  });
});
