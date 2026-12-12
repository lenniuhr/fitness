// Suggestion rule (spec "Logging and suggestions").
// The user always picks the weight. The app prefills last time's numbers,
// flags when set 1 is ready to go up, and aims for one more rep somewhere.
// "Last time" means the last session of this exercise in the same fatigue
// bucket, falling back to the most recent session in any bucket.

import { entryStart } from './fatigue';
import { epley } from './levels';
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
 * Finds the two reference sessions for an exercise: the latest one in the given
 * bucket and the latest one overall. Only entries with at least one working set
 * count, and only those that started before `beforeIso`.
 */
export function findLastTimes(
  workouts: Workout[],
  exerciseId: string,
  bucket: Bucket,
  beforeIso: string,
  excludeWorkoutId?: string,
): LastTimes {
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
  refs.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { anywhere: refs[0], sameBucket: refs.find((r) => r.bucket === bucket) };
}

/** The basis for prefill and targets: same bucket first, then anywhere. */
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
 * Compares a set with the same working set last time. Heavier with at least the
 * same reps, or the same weight with more reps, is better. Partials never count.
 */
export function compareSet(today: Pick<SetLog, 'weight' | 'reps'>, last?: Pick<SetLog, 'weight' | 'reps'>): SetComparison {
  if (!last) return 'new';
  if (today.weight === last.weight && today.reps === last.reps) return 'same';
  if (today.weight >= last.weight && today.reps >= last.reps) return 'better';
  if (today.weight > last.weight && today.reps < last.reps) {
    // Heavier but fewer reps: judge by estimated strength so a weight jump is not
    // flagged as a step back.
    return epley(today.weight, today.reps) >= epley(last.weight, last.reps) ? 'better' : 'worse';
  }
  return 'worse';
}

/** The target is met when any working set beats its counterpart from last time. */
export function targetMet(today: SetLog[], basis: Reference | undefined): boolean {
  if (!basis) return false;
  const prev = workingSets(basis.sets);
  return workingSets(today).some((s, i) => compareSet(s, prev[i]) === 'better');
}
