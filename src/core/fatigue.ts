// Fatigue model (spec "Fatigue model").
// Each exercise has a muscle vector: 1.0 for the primary, 0.5 per secondary.
// Every working set logged in the session adds its exercise's vector to the
// session's fatigue vector. Before an exercise, its pre-fatigue score is the
// dot product of its own vector with that fatigue vector, so curls after rows
// and bench after pushdowns both register.

import type { Bucket, Entry, Exercise, MuscleId, Workout } from './types';

export type Vector = Partial<Record<MuscleId, number>>;

/**
 * Bucket thresholds in set-equivalents. Starting guesses from the spec; the raw
 * score is stored with every entry so these can be re-cut later.
 */
export const FATIGUE_THRESHOLDS = {
  /** A score at or above this is "fatigued"; anything above zero below it is "pre-fatigued". */
  fatigued: 3,
};

// Scores are sums of 0.5 and 1.0 products, so anything this small is float noise.
const EPSILON = 1e-9;

export function muscleVector(ex: Pick<Exercise, 'primary' | 'secondary'>): Vector {
  const v: Vector = {};
  for (const m of ex.secondary) v[m] = 0.5;
  // Primary last, so a muscle listed both ways still counts as primary.
  v[ex.primary] = 1;
  return v;
}

export function addInto(acc: Vector, v: Vector, times = 1): Vector {
  for (const [m, x] of Object.entries(v) as [MuscleId, number][]) acc[m] = (acc[m] ?? 0) + x * times;
  return acc;
}

export function dot(a: Vector, b: Vector): number {
  let sum = 0;
  for (const [m, x] of Object.entries(a) as [MuscleId, number][]) sum += x * (b[m] ?? 0);
  return sum;
}

export function bucketFor(score: number): Bucket {
  if (score < EPSILON) return 'fresh';
  if (score < FATIGUE_THRESHOLDS.fatigued - EPSILON) return 'pre';
  return 'fatigued';
}

/** The moment an entry started: its first logged set, warmups included. */
export function entryStart(entry: Entry): string | undefined {
  let first: string | undefined;
  for (const s of entry.sets) if (first === undefined || s.loggedAt < first) first = s.loggedAt;
  return first;
}

/**
 * Fatigue vector of everything logged in the workout strictly before `beforeIso`,
 * leaving out one entry (the exercise being scored). Ordering by timestamps
 * instead of list position means dragging slots around never changes history.
 */
export function sessionFatigue(
  workout: Workout,
  exercisesById: Map<string, Exercise>,
  beforeIso: string,
  excludeEntryId?: string,
): Vector {
  const acc: Vector = {};
  for (const entry of workout.entries) {
    if (entry.id === excludeEntryId || !entry.exerciseId) continue;
    const ex = exercisesById.get(entry.exerciseId);
    if (!ex) continue;
    const workingBefore = entry.sets.filter((s) => !s.warmup && s.loggedAt < beforeIso).length;
    if (workingBefore > 0) addInto(acc, muscleVector(ex), workingBefore);
  }
  return acc;
}

/**
 * Pre-fatigue score of an entry. For an entry that already has sets, the score
 * is taken at its first set; for one not started yet, at `nowIso`.
 */
export function preFatigue(
  workout: Workout,
  entry: Entry,
  exercise: Exercise,
  exercisesById: Map<string, Exercise>,
  nowIso: string,
): { score: number; bucket: Bucket } {
  const at = entryStart(entry) ?? nowIso;
  const score = dot(muscleVector(exercise), sessionFatigue(workout, exercisesById, at, entry.id));
  return { score, bucket: bucketFor(score) };
}

/**
 * Recomputes score and bucket for every started entry. Used after editing a
 * workout in History, because deleting or moving a set changes what came before.
 */
export function recomputeFatigue(workout: Workout, exercisesById: Map<string, Exercise>): Workout {
  const entries = workout.entries.map((entry) => {
    const ex = entry.exerciseId ? exercisesById.get(entry.exerciseId) : undefined;
    const start = entryStart(entry);
    if (!ex || !start) return { ...entry, fatigueScore: undefined, fatigueBucket: undefined };
    const { score, bucket } = preFatigue(workout, entry, ex, exercisesById, start);
    return { ...entry, fatigueScore: score, fatigueBucket: bucket };
  });
  return { ...workout, entries };
}
