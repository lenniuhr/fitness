import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => vi.stubGlobal('location', { search: '' }));

import { clock } from '../core/clock';
import type { Workout } from '../core/types';
import { buff, level, setDebugEnabled, uber, updateSettings, workouts } from './store';

describe('turning the test panel off', () => {
  it('puts the clock back to the real time, so real workouts get the right date', () => {
    setDebugEnabled(true);
    clock.jump(3 * 24 * 3600_000);
    expect(clock.isAltered()).toBe(true);
    setDebugEnabled(false);
    expect(clock.isAltered()).toBe(false);
  });
});

describe('the main level', () => {
  const done = (id: string): Workout => ({
    id,
    name: 'W',
    startedAt: clock.nowIso(),
    finishedAt: clock.nowIso(),
    entries: [{ id: 'e', pool: [], sets: [{ id: 's', weight: 1, reps: 1, warmup: false, loggedAt: clock.nowIso() }] }],
  });

  it('is the strength plus a tenth per step of the buff, after the goal in the settings', () => {
    workouts.value = [done('a'), done('b')];
    expect(buff.value).toEqual({ steps: 0, done: 2 });
    expect(level.value).toBe(uber.value);
    updateSettings({ workoutsPerWeek: 2 });
    expect(buff.value).toEqual({ steps: 1, done: 2 });
    expect(level.value).toBeCloseTo(uber.value + 0.1, 9);
  });
});
