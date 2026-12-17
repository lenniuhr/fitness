import { describe, expect, it } from 'vitest';
import { STRETCHES, chain, dayKey, holdsAt, positionAt, startOfStep, steps, totalSec } from './stretching';
import { DEFAULT_STRETCHING } from './types';

const routine = { ...DEFAULT_STRETCHING, pauseSec: 10, items: [{ id: 'downward-dog', sec: 30 }, { id: 'figure-four', sec: 45 }] };

describe('the steps of a stretching routine', () => {
  it('puts a pause before every hold, and holds a one-sided stretch on both sides', () => {
    expect(steps(routine).map((s) => [s.hold, s.stretch.id, s.side, s.sec])).toEqual([
      [false, 'downward-dog', undefined, 10],
      [true, 'downward-dog', undefined, 30],
      [false, 'figure-four', 'left', 10],
      [true, 'figure-four', 'left', 45],
      [false, 'figure-four', 'right', 10],
      [true, 'figure-four', 'right', 45],
    ]);
    expect(totalSec(routine)).toBe(150);
  });

  it('leaves out a stretch this version does not know', () => {
    expect(steps({ ...routine, items: [{ id: 'gone', sec: 30 }] })).toEqual([]);
  });

  it('starts with stretches the library knows', () => {
    const known = STRETCHES.map((s) => s.id);
    expect(DEFAULT_STRETCHING.items.filter((i) => !known.includes(i.id))).toEqual([]);
  });

  it('spares the lower back by default, without the two full forward folds', () => {
    expect(DEFAULT_STRETCHING.items.map((i) => i.id)).toEqual(['downward-dog', 'calf-wall', 'straddle-side', 'lying-hamstring', 'figure-four', 'childs-pose']);
  });

  it('holds the fold to one leg on both sides', () => {
    expect(steps({ pauseSec: 10, items: [{ id: 'straddle-side', sec: 45 }], days: [] }).map((s) => s.side)).toEqual(['left', 'left', 'right', 'right']);
  });

  it('knows the step and the time left in it', () => {
    const list = steps(routine);
    expect([0, 9.5, 10, 39, 40, 149].map((t) => positionAt(list, t))).toEqual([
      { index: 0, left: 10 },
      { index: 0, left: 0.5 },
      { index: 1, left: 30 },
      { index: 1, left: 1 },
      { index: 2, left: 10 },
      { index: 5, left: 1 },
    ]);
    expect(positionAt(list, 150)).toBeNull();
    expect(list.map((_, i) => startOfStep(list, i))).toEqual([0, 10, 40, 50, 95, 105]);
    expect([0, 1, 2, 5].map((i) => holdsAt(list, i))).toEqual([0, 0, 1, 2]);
  });
});

describe('the chain of stretching days', () => {
  // A Thursday; the week began on Monday 14 December.
  const now = new Date(2026, 11, 17, 9);
  const day = (back: number) => dayKey(new Date(2026, 11, 17 - back));
  const count = (...back: number[]) => chain(back.map(day), now).count;

  it('counts the days up to yesterday until today is done', () => {
    expect(chain([day(1), day(2)], now)).toMatchObject({ count: 2, doneToday: false });
    expect(chain([day(0), day(1), day(2)], now)).toMatchObject({ count: 3, doneToday: true });
    expect(chain([], now)).toMatchObject({ count: 0, doneToday: false });
  });

  it('survives one free day per week, which does not count itself', () => {
    expect(count(0, 2, 3)).toBe(3);
    expect(count(2, 3)).toBe(2);
    // Wednesday and Saturday are free: two different weeks.
    expect(count(0, 2, 3, 4, 6)).toBe(5);
  });

  it('breaks at the second missed day of a week', () => {
    expect(count(0, 3)).toBe(1);
    expect(count(3)).toBe(0);
  });

  it('shows the last seven days, a free day only inside the chain', () => {
    expect(chain([day(0), day(2), day(3), day(5)], now).week.map((d) => d.state)).toEqual(['none', 'done', 'free', 'done', 'done', 'free', 'done']);
    expect(chain([day(2)], now).week.map((d) => d.state)).toEqual(['none', 'none', 'none', 'none', 'done', 'free', 'none']);
  });

  it('counts calendar days across the clock change', () => {
    const days = [23, 24, 25, 26].map((d) => dayKey(new Date(2026, 9, d, 23, 30)));
    expect(chain(days, new Date(2026, 9, 27, 0, 10)).count).toBe(4);
  });
});
