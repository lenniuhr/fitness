// Fatigue model: how many exercises for the same muscles came before this one.
// Each exercise has a muscle vector: 1.0 for the primary, 0.5 per secondary.
// The dot product of two vectors says how much they overlap, so curls after
// rows and bench after pushdowns both register. Every earlier exercise of the
// workout adds its overlap, at most 1.
// WHY exercises and not sets: the user is stronger in the first exercise for a
// muscle, and whether two or three sets came before makes no difference. Scored
// by sets, one more set would compare a lift with another group of sessions.

import type { Bucket, Entry, Exercise, MuscleId, Workout } from './types';

export type Vector = Partial<Record<MuscleId, number>>;

/**
 * Bucket thresholds in exercises for the same muscles. Half an exercise is one
 * that trained the muscle as a helper only; less than that is not felt. At one
 * and a half, three back exercises leave the biceps low for curls.
 */
export const FATIGUE_THRESHOLDS = {
  pre: 0.5,
  fatigued: 1.5,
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

export function dot(a: Vector, b: Vector): number {
  let sum = 0;
  for (const [m, x] of Object.entries(a) as [MuscleId, number][]) sum += x * (b[m] ?? 0);
  return sum;
}

export function bucketFor(score: number): Bucket {
  if (score < FATIGUE_THRESHOLDS.pre - EPSILON) return 'fresh';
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
 * Pre-fatigue score of an entry. For an entry that already has sets, the score
 * is taken at its first set; for one not started yet, at `nowIso`. Earlier
 * exercises are found by the time of their first working set, not by their place
 * in the list, so dragging slots around never changes history.
 */
export function preFatigue(
  workout: Workout,
  entry: Entry,
  exercise: Exercise,
  exercisesById: Map<string, Exercise>,
  nowIso: string,
): { score: number; bucket: Bucket } {
  const at = entryStart(entry) ?? nowIso;
  const own = muscleVector(exercise);
  let score = 0;
  for (const other of workout.entries) {
    const ex = other.exerciseId ? exercisesById.get(other.exerciseId) : undefined;
    if (other.id === entry.id || !ex) continue;
    if (other.sets.some((s) => !s.warmup && s.loggedAt < at)) score += Math.min(1, dot(own, muscleVector(ex)));
  }
  return { score, bucket: bucketFor(score) };
}

/**
 * Recomputes score and bucket for every started entry. Used after editing a
 * workout, because removing a set can change what came before, and on loading,
 * so workouts logged under an older rule follow the current one.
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
