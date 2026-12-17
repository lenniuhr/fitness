// The daily stretch: the library of stretches, the timed steps of the routine
// and the chain of days. Everything pure; state/stretch.ts runs the clock.

import type { Stretching } from './types';
import { startOfWeek } from './weeks';

export interface Stretch {
  id: string;
  name: string;
  /** Held once on the left and once on the right. The picture shows the right side. */
  twoSided?: boolean;
}

/** Each one needs a picture of the same name in src/assets/stretches, see tools/stretches. */
export const STRETCHES: Stretch[] = [
  { id: 'standing-fold', name: 'Standing Forward Fold' },
  { id: 'straddle-side', name: 'Standing Fold to One Leg', twoSided: true },
  { id: 'downward-dog', name: 'Downward Dog' },
  { id: 'calf-wall', name: 'Calf Stretch at the Wall', twoSided: true },
  { id: 'lying-hamstring', name: 'Lying Hamstring Stretch', twoSided: true },
  { id: 'figure-four', name: 'Figure Four', twoSided: true },
  { id: 'seated-fold', name: 'Seated Forward Fold' },
  { id: 'childs-pose', name: "Child's Pose" },
];
export const stretchById = new Map(STRETCHES.map((s) => [s.id, s]));

// ---------- the routine ----------

export interface Step {
  /** False for the pause in which you get into the position of the next hold. */
  hold: boolean;
  stretch: Stretch;
  side?: 'left' | 'right';
  sec: number;
}

export function steps(routine: Stretching): Step[] {
  return routine.items.flatMap(({ id, sec }) => {
    const stretch = stretchById.get(id);
    if (!stretch) return [];
    const sides = stretch.twoSided ? (['left', 'right'] as const) : [undefined];
    return sides.flatMap((side) => [
      { hold: false, stretch, side, sec: routine.pauseSec },
      { hold: true, stretch, side, sec },
    ]);
  });
}

const lengthOf = (list: Step[]) => list.reduce((sum, s) => sum + s.sec, 0);
export const totalSec = (routine: Stretching) => lengthOf(steps(routine));
export const startOfStep = (list: Step[], index: number) => lengthOf(list.slice(0, index));
/** How many holds are finished when a step begins. */
export const holdsAt = (list: Step[], index: number) => list.slice(0, index).filter((s) => s.hold).length;

/** The step after that many seconds, or null when all are over. */
export function positionAt(list: Step[], elapsedSec: number): { index: number; left: number } | null {
  let end = 0;
  for (let index = 0; index < list.length; index++) {
    end += list[index].sec;
    if (elapsedSec < end) return { index, left: end - elapsedSec };
  }
  return null;
}

// ---------- the chain ----------

/** The local calendar day, "2026-12-17". */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface ChainDay {
  date: Date;
  /** free: missed, but the chain goes on. */
  state: 'done' | 'free' | 'none';
}
export interface Chain {
  /** Days stretched in the running chain; free days do not count. */
  count: number;
  doneToday: boolean;
  /** The last seven days, today last. */
  week: ChainDay[];
}

/**
 * One missed day per calendar week is free. WHY: one bad day should not cost a
 * long chain, because after that the whole habit often ends. Today is open
 * until midnight, so it never breaks anything.
 */
export function chain(days: string[], now: Date): Chain {
  const done = new Set(days);
  // By calendar day, not by 24 hours, because of the clock changes.
  const ago = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  const doneToday = done.has(dayKey(now));
  const first = [...done].sort()[0];
  const free = new Set<string>();
  const usedWeeks = new Set<number>();
  let count = doneToday ? 1 : 0;
  // Free days only become part of the chain once a stretched day comes before them.
  let open: string[] = [];
  for (let n = 1; first && dayKey(ago(n)) >= first; n++) {
    const key = dayKey(ago(n));
    if (done.has(key)) {
      count++;
      open.forEach((k) => free.add(k));
      open = [];
      continue;
    }
    const week = startOfWeek(ago(n)).getTime();
    if (usedWeeks.has(week)) break;
    usedWeeks.add(week);
    open.push(key);
  }
  const week = Array.from({ length: 7 }, (_, i): ChainDay => {
    const date = ago(6 - i);
    const key = dayKey(date);
    return { date, state: done.has(key) ? 'done' : free.has(key) ? 'free' : 'none' };
  });
  return { count, doneToday, week };
}
