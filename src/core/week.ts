// Weekly counter: a plain "3 workouts this week", with no goal and no streak.

import type { Workout } from './types';

/** Monday 00:00 local time of the week containing `now`. */
export function startOfWeek(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  // getDay(): Sunday 0 … Saturday 6; shift so Monday is 0.
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Finished workouts with at least one set, started this week up to now. */
export function workoutsThisWeek(workouts: Workout[], now: Date): number {
  const from = startOfWeek(now).toISOString();
  const to = now.toISOString();
  return workouts.filter(
    (w) => w.finishedAt && w.startedAt >= from && w.startedAt <= to && w.entries.some((e) => e.sets.length > 0),
  ).length;
}
