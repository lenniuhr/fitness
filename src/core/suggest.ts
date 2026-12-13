// Suggestion rule (spec "Logging and suggestions").
// The user always picks the weight. The app prefills last time's numbers, shows
// the recent best of each set next to them, and flags when set 1 is ready to go up.
// "Last time" means the last session of this exercise in the same fatigue
// bucket, falling back to the most recent session in any bucket.

import { entryStart } from './fatigue';
import { epley, WINDOW_MS } from './levels';
import type { Bucket, SetLog, Workout } from './types';

export interface Reference {
  workoutId: string;
  /** When the exercise was done in that session (its first set). */
  at: string;
  bucket: Bucket;
  /** All sets of that entry in logged order, warmups included and flagged. */
  sets: SetLog[];
}

export interface LastTimes {
  sameBucket?: Reference;
  anywhere?: Reference;
}

export function workingSets(sets: SetLog[]): SetLog[] {
  return sets.filter((s) => !s.warmup);
}

/**
 * Every session of an exercise, newest first. Only entries with at least one
 * working set count, and only those that started before `beforeIso`.
 */
export function sessionsOf(workouts: Workout[], exerciseId: string, beforeIso: string, excludeWorkoutId?: string): Reference[] {
  const refs: Reference[] = [];
  for (const w of workouts) {
    if (w.id === excludeWorkoutId) continue;
    for (const e of w.entries) {
      if (e.exerciseId !== exerciseId || workingSets(e.sets).length === 0) continue;
      const at = entryStart(e);
      if (!at || at >= beforeIso) continue;
      const sets = [...e.sets].sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : 1));
      refs.push({ workoutId: w.id, at, bucket: e.fatigueBucket ?? 'fresh', sets });
    }
  }
  return refs.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** The two reference sessions for prefilling: the latest one in the given bucket and the latest one overall. */
export function findLastTimes(
  workouts: Workout[],
  exerciseId: string,
  bucket: Bucket,
  beforeIso: string,
  excludeWorkoutId?: string,
): LastTimes {
  const refs = sessionsOf(workouts, exerciseId, beforeIso, excludeWorkoutId);
  return { anywhere: refs[0], sameBucket: refs.find((r) => r.bucket === bucket) };
}

/** The basis for prefill: same bucket first, then anywhere. */
export function basisOf(last: LastTimes): Reference | undefined {
  return last.sameBucket ?? last.anywhere;
}

export interface PrefillRow {
  weight: number;
  reps: number;
  warmup: boolean;
}

/**
 * Rows to show before the first set. Repeating last time must cost one tap per
 * set, so last time's numbers are copied as they were, warmups included. With
 * no history, three empty working rows at the bottom of the rep range.
 */
export function prefillRows(basis: Reference | undefined, repMin: number, defaultSets = 3): PrefillRow[] {
  if (!basis) return Array.from({ length: defaultSets }, () => ({ weight: 0, reps: repMin, warmup: false }));
  return basis.sets.map((s) => ({ weight: s.weight, reps: s.reps, warmup: s.warmup }));
}

/**
 * "Ready to go up": the first working set reached the top of the rep range.
 * Only set 1 counts, because sets typically run 12/10/9 near failure and
 * demanding the top on every set would mean sandbagging set 1.
 */
export function readyToGoUp(sets: SetLog[], repMax: number): boolean {
  const first = workingSets(sets)[0];
  return !!first && first.reps >= repMax;
}

export type SetComparison = 'better' | 'same' | 'worse' | 'new';

/**
 * Compares a set with an earlier one. At least as much of both weight and reps
 * is better, less of both is worse. When one goes up and the other down, the
 * estimated strength decides, so neither a weight jump nor a lighter set with
 * many more reps is flagged as a step back.
 *
 * @param bodyLoad bodyweight for bodyweight lifts, whose logged weight is only
 * the part added to it; 0 for everything else.
 */
export function compareSet(today: Pick<SetLog, 'weight' | 'reps'>, last?: Pick<SetLog, 'weight' | 'reps'>, bodyLoad = 0): SetComparison {
  if (!last) return 'new';
  if (today.weight === last.weight && today.reps === last.reps) return 'same';
  if (today.weight >= last.weight && today.reps >= last.reps) return 'better';
  if (today.weight <= last.weight && today.reps <= last.reps) return 'worse';
  return epley(bodyLoad + today.weight, today.reps) >= epley(bodyLoad + last.weight, last.reps) ? 'better' : 'worse';
}

/**
 * "Previous" in the set list: for working set 1, 2, 3 the best that set has been
 * in the 8 weeks up to the exercise's most recent session. WHY not 8 weeks up to
 * today: after a long break the column would be empty exactly when the old
 * numbers are needed most; the strength levels use the same window.
 *
 * Sessions in the same fatigue bucket win, because a set done tired should not
 * be measured against one done fresh. A set never done in that bucket falls
 * back to its best in any bucket.
 *
 * @param refs sessions newest first, as sessionsOf returns them
 */
export function bestPerSet(refs: Reference[], bucket: Bucket, bodyLoad = 0): SetLog[] {
  if (refs.length === 0) return [];
  const from = new Date(Date.parse(refs[0].at) - WINDOW_MS).toISOString();
  const recent = refs.filter((r) => r.at >= from);
  const sameBucket = recent.filter((r) => r.bucket === bucket);
  const bestAt = (group: Reference[], i: number) =>
    group
      .map((r) => workingSets(r.sets)[i])
      .filter((s): s is SetLog => !!s)
      .reduce<SetLog | undefined>((best, s) => (!best || compareSet(s, best, bodyLoad) === 'better' ? s : best), undefined);
  const count = Math.max(...recent.map((r) => workingSets(r.sets).length));
  return Array.from({ length: count }, (_, i) => (bestAt(sameBucket, i) ?? bestAt(recent, i))!);
}

/** The target is met when any working set beats its counterpart from last time. */
export function targetMet(today: SetLog[], basis: Reference | undefined): boolean {
  if (!basis) return false;
  const prev = workingSets(basis.sets);
  return workingSets(today).some((s, i) => compareSet(s, prev[i]) === 'better');
}
