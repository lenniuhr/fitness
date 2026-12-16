// The training buff: a small bonus on the main level, kept up by regular
// training. Every week with enough workouts adds a step, every week with too few
// takes one away. WHY one step and not all: a holiday or a cold should cost a
// little, not weeks of work. Always counted again from the whole history, so
// edited, deleted and imported workouts need no extra care.

import type { Workout } from './types';

/** Full after five weeks: half a level. */
export const BUFF_MAX_STEPS = 5;
/** Steps per level; a division keeps 0.3 exact where 3 * 0.1 would not. */
export const BUFF_STEPS_PER_LEVEL = 10;

export interface Buff {
  steps: number;
  /** Workouts of the current week, counted up to the goal. */
  done: number;
}

/** Monday 00:00 local time of the week containing `d`. */
function startOfWeek(d: Date): Date {
  // getDay(): Sunday 0 … Saturday 6; shift so Monday is 0.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

export function trainingBuff(workouts: Workout[], now: Date, goal: number): Buff {
  const perWeek = new Map<number, number>();
  for (const w of workouts) {
    if (!w.finishedAt || !w.entries.some((e) => e.sets.length > 0)) continue;
    const week = startOfWeek(new Date(w.startedAt)).getTime();
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const current = startOfWeek(now);
  const done = Math.min(goal, perWeek.get(current.getTime()) ?? 0);
  let steps = 0;
  if (perWeek.size) {
    // By calendar day, not by 7 × 24 hours, because of the clock changes.
    for (const week = new Date(Math.min(...perWeek.keys())); week < current; week.setDate(week.getDate() + 7)) {
      const enough = (perWeek.get(week.getTime()) ?? 0) >= goal;
      steps = enough ? Math.min(BUFF_MAX_STEPS, steps + 1) : Math.max(0, steps - 1);
    }
  }
  // The current week can only add: it is not over yet.
  if (done >= goal) steps = Math.min(BUFF_MAX_STEPS, steps + 1);
  return { steps, done };
}
