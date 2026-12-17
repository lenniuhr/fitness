import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => vi.stubGlobal('location', { search: '' }));

import { clock } from '../core/clock';
import { positionAt } from '../core/stretching';
import { DEFAULT_SETTINGS } from '../core/types';
import { settings } from './store';
import { elapsedSec, markStretchedToday, pauseStretching, resumeStretching, skipBack, skipForward, startStretching, stretchChain, stretchRun } from './stretch';

const index = () => positionAt(stretchRun.value!.steps, elapsedSec(stretchRun.value!))?.index;

describe('the running stretch', () => {
  beforeEach(() => {
    clock.freeze();
    // Pause 10, hold 30, pause 10, hold 20.
    settings.value = { ...DEFAULT_SETTINGS, stretching: { pauseSec: 10, items: [{ id: 'downward-dog', sec: 30 }, { id: 'childs-pose', sec: 20 }], days: [] } };
    startStretching();
  });

  it('runs with the clock and stands still while paused', () => {
    clock.jump(12_000);
    expect(elapsedSec(stretchRun.value!)).toBe(12);
    pauseStretching();
    clock.jump(60_000);
    expect(elapsedSec(stretchRun.value!)).toBe(12);
    resumeStretching();
    clock.jump(3_000);
    expect(elapsedSec(stretchRun.value!)).toBe(15);
  });

  it('skips forward step by step and to the end', () => {
    expect([1, 2, 3, undefined].map(() => (skipForward(), index()))).toEqual([1, 2, 3, undefined]);
  });

  it('goes back to the pause before the hold, then to the stretch before', () => {
    clock.jump(55_000);
    expect([index(), (skipBack(), index()), (skipBack(), index()), (skipBack(), index())]).toEqual([3, 2, 0, 0]);
  });

  it('counts a day once', () => {
    markStretchedToday();
    markStretchedToday();
    expect(settings.value.stretching.days).toHaveLength(1);
    expect(stretchChain.value).toMatchObject({ count: 1, doneToday: true });
  });
});
