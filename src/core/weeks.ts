// Calendar weeks, Monday to Sunday in local time, and the workout time in them.

import type { Workout } from './types';

/** Monday 00:00 local time of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  // getDay(): Sunday 0 … Saturday 6; shift so Monday is 0.
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

export interface WeekTime {
  start: Date;
  minutes: number;
}

/** The last `count` weeks up to the current one, oldest first. */
export function weeklyMinutes(workouts: Workout[], now: Date, count: number): WeekTime[] {
  const current = startOfWeek(now);
  // By calendar day, not by 7 × 24 hours, because of the clock changes.
  const weeks = Array.from({ length: count }, (_, i) => ({
    start: new Date(current.getFullYear(), current.getMonth(), current.getDate() - 7 * (count - 1 - i)),
    minutes: 0,
  }));
  const byStart = new Map(weeks.map((w) => [w.start.getTime(), w]));
  for (const w of workouts) {
    const week = w.finishedAt && byStart.get(startOfWeek(new Date(w.startedAt)).getTime());
    if (week) week.minutes += (Date.parse(w.finishedAt!) - Date.parse(w.startedAt)) / 60_000;
  }
  return weeks;
}
