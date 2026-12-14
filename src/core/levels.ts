// Strength levels (spec "Levels and anchors").
// Each of eight muscle groups has one fixed anchor lift. Its level from 0 to 10
// comes from the best set of its last 8 weeks of training, measured against
// Strength Level's per-bodyweight standards for men.

import standardsData from '../data/standards.json';
import { WEEK } from './clock';
import type { AnchorId, BodyweightEntry, Exercise, SetLog, Workout } from './types';
import { ANCHORS } from './types';

export interface AnchorStandard {
  lift: string;
  load: 'total' | 'bodyweightPlusAdded';
  level0?: number;
  level0Added?: number;
  multiplier: number;
  rows: number[][];
}

export interface StandardsFile {
  sex: string;
  anchors: Record<AnchorId, AnchorStandard>;
}

export const STANDARDS = standardsData as unknown as StandardsFile;

/** Sets above this rep count say little about the 1RM and are ignored. */
export const MAX_REPS_FOR_LEVEL = 12;
/** Best set of the 8 weeks up to the anchor's most recent session. */
export const WINDOW_MS = 8 * WEEK;
/** After this long without the anchor, its level is marked stale. */
export const STALE_AFTER_MS = 8 * WEEK;
/** Decay (v2): one level per further 8 weeks once stale. Starting guess. */
export const DECAY_PERIOD_MS = 8 * WEEK;
/** Used for the standards when no bodyweight has been logged yet. */
export const DEFAULT_BODYWEIGHT = 80;

/**
 * One rank per two levels, starting at each even level, which is also where the
 * standards table has its columns. Challenger is level 10 alone.
 */
export const RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Challenger'] as const;

export const ANCHOR_LABELS: Record<AnchorId, string> = {
  chest: 'Chest',
  lats: 'Lats',
  upperBack: 'Upper back',
  shoulders: 'Shoulders',
  quads: 'Quads',
  hamstrings: 'Hamstrings & glutes',
  biceps: 'Biceps',
  triceps: 'Triceps',
};

/** Estimated one-rep max by Epley: weight × (1 + reps / 30). */
export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

/** Index into RANKS of the rank reached so far: 0 for Bronze, 5 for Challenger. */
export function rankIndex(level: number): number {
  // From the whole level, the same one that picks the division, so the two never disagree.
  return Math.max(0, Math.min(RANKS.length - 1, Math.floor(Math.floor(level + 1e-9) / 2)));
}

/**
 * The rank reached so far, with its division: the display shows "5.9 · Gold II",
 * "6.1 · Platinum I". The division is the whole level, even I and odd II.
 */
export function rankName(level: number): string {
  const rank = rankIndex(level);
  if (rank === RANKS.length - 1) return RANKS[rank];
  return `${RANKS[rank]} ${Math.floor(level + 1e-9) % 2 === 1 ? 'II' : 'I'}`;
}

/**
 * Loads for [level 0, beginner, novice, intermediate, advanced, elite] at a
 * bodyweight, read from the table rows by linear interpolation between the two
 * nearest bodyweights (clamped at the table's ends).
 */
export function tierLoads(std: AnchorStandard, bodyweight: number): number[] {
  const rows = std.rows;
  let row: number[];
  const last = rows[rows.length - 1];
  if (bodyweight <= rows[0][0]) row = rows[0].slice(1);
  else if (bodyweight >= last[0]) row = last.slice(1);
  else {
    const i = rows.findIndex((r, idx) => r[0] <= bodyweight && rows[idx + 1][0] > bodyweight);
    const a = rows[i];
    const b = rows[i + 1];
    const t = (bodyweight - a[0]) / (b[0] - a[0]);
    row = a.slice(1).map((x, k) => x + (b[k + 1] - x) * t);
  }
  const m = std.multiplier ?? 1;
  if (std.load === 'bodyweightPlusAdded') {
    // Pull-up rows hold added weight; the load is the whole body plus that.
    return [bodyweight + (std.level0Added ?? -40), ...row.map((x) => (bodyweight + x) * m)];
  }
  return [std.level0 ?? 0, ...row.map((x) => x * m)];
}

/**
 * Level for a one-rep-max load. From level 0 to 2 the scale is linear (the jump
 * from an empty bar to a beginner's lift, which new lifters cover fastest).
 * Above that it is geometric between tiers, so odd levels sit at the geometric
 * mean of their neighbours and every level is a similar relative step.
 * Capped at 10: elite is the top on purpose.
 */
export function levelFromLoad(load: number, tiers: number[]): number {
  const [l0, beginner] = tiers;
  if (!(load > l0)) return 0;
  if (load < beginner) return (2 * (load - l0)) / (beginner - l0);
  for (let k = 1; k < tiers.length - 1; k++) {
    const lo = tiers[k];
    const hi = tiers[k + 1];
    if (hi <= lo) continue;
    if (load < hi) return 2 * k + (2 * Math.log(load / lo)) / Math.log(hi / lo);
  }
  return 10;
}

/** Bodyweight at a moment: the latest entry at or before it, else the earliest entry. */
export function bodyweightAt(log: BodyweightEntry[], iso: string): number | undefined {
  if (log.length === 0) return undefined;
  const sorted = [...log].sort((a, b) => (a.date < b.date ? -1 : 1));
  let found = sorted[0].kg;
  for (const e of sorted) if (e.date <= iso) found = e.kg;
  return found;
}

/** A set counts for levels only as a full-rep working set of at most 12 reps. */
export function countsForLevel(s: SetLog): boolean {
  return !s.warmup && s.reps >= 1 && s.reps <= MAX_REPS_FOR_LEVEL;
}

export interface BestSet {
  workoutId: string;
  weight: number;
  reps: number;
  load: number;
  e1rm: number;
  at: string;
}

export interface AnchorStatus {
  anchor: AnchorId;
  exerciseId?: string;
  /** Level shown: 0 when unrated. In v1 decay is not applied. */
  level: number;
  /** The level with v2 decay applied, for the debug inspector. */
  decayedLevel: number;
  rated: boolean;
  stale: boolean;
  best?: BestSet;
  lastDone?: string;
  tiers: number[];
  bodyweight: number;
  bodyweightKnown: boolean;
}

export interface LevelOptions {
  applyDecay?: boolean;
}

export function anchorStatus(
  anchor: AnchorId,
  exercise: Exercise | undefined,
  workouts: Workout[],
  bodyweightLog: BodyweightEntry[],
  now: Date,
  opts: LevelOptions = {},
): AnchorStatus {
  const nowIso = now.toISOString();
  const std = STANDARDS.anchors[anchor];
  const loggedBw = bodyweightAt(bodyweightLog, nowIso);
  const bodyweight = loggedBw ?? DEFAULT_BODYWEIGHT;
  const tiers = tierLoads(std, bodyweight);
  const base: AnchorStatus = {
    anchor,
    exerciseId: exercise?.id,
    level: 0,
    decayedLevel: 0,
    rated: false,
    stale: false,
    tiers,
    bodyweight,
    bodyweightKnown: loggedBw !== undefined,
  };
  if (!exercise) return base;

  const sets: { set: SetLog; workoutId: string }[] = [];
  for (const w of workouts)
    for (const e of w.entries)
      if (e.exerciseId === exercise.id)
        for (const s of e.sets) if (countsForLevel(s) && s.loggedAt <= nowIso) sets.push({ set: s, workoutId: w.id });
  if (sets.length === 0) return base;

  const lastDone = sets.reduce((m, x) => (x.set.loggedAt > m ? x.set.loggedAt : m), sets[0].set.loggedAt);
  const lastMs = Date.parse(lastDone);
  // The window hangs off the most recent session, not off today, so a stale
  // anchor keeps the level it earned instead of dropping to 0 (spec fix 2026-12-12).
  const windowStart = new Date(lastMs - WINDOW_MS).toISOString();

  let best: BestSet | undefined;
  for (const { set, workoutId } of sets) {
    if (set.loggedAt < windowStart) continue;
    const load = std.load === 'bodyweightPlusAdded' ? (bodyweightAt(bodyweightLog, set.loggedAt) ?? bodyweight) + set.weight : set.weight;
    const e1rm = epley(load, set.reps);
    if (!best || e1rm > best.e1rm) best = { workoutId, weight: set.weight, reps: set.reps, load, e1rm, at: set.loggedAt };
  }

  const level = best ? levelFromLoad(best.e1rm, tiers) : 0;
  const sinceMs = now.getTime() - lastMs;
  const stale = sinceMs > STALE_AFTER_MS;
  // Continuous decay: one full level per further 8 weeks, never below 0.
  const decay = stale ? (sinceMs - STALE_AFTER_MS) / DECAY_PERIOD_MS : 0;
  const decayedLevel = Math.max(0, level - decay);
  return {
    ...base,
    level: opts.applyDecay ? decayedLevel : level,
    decayedLevel,
    rated: true,
    stale,
    best,
    lastDone,
  };
}

/**
 * What is still missing to the next rank: its name and the kg of estimated
 * one-rep max between the best set and that rank's standard. The next rank is
 * the next even level, so division I skips over division II. Rounded up to
 * whole kg, so it reads at least 1 kg until the rank is reached. Nothing for
 * Challenger and for unrated anchors.
 */
export function nextRank(status: AnchorStatus): { name: string; kg: number } | undefined {
  if (!status.rated || !status.best) return undefined;
  const next = rankIndex(status.level) + 1;
  if (next >= RANKS.length) return undefined;
  return { name: RANKS[next], kg: Math.max(1, Math.ceil(status.tiers[next] - status.best.e1rm)) };
}

/** Finds each anchor's exercise: the one exercise flagged with that anchor. */
export function anchorExercises(exercises: Exercise[]): Map<AnchorId, Exercise> {
  const map = new Map<AnchorId, Exercise>();
  for (const ex of exercises) if (ex.anchor && !map.has(ex.anchor)) map.set(ex.anchor, ex);
  return map;
}

export function allAnchorStatuses(
  exercises: Exercise[],
  workouts: Workout[],
  bodyweightLog: BodyweightEntry[],
  now: Date,
  opts: LevelOptions = {},
): AnchorStatus[] {
  const byAnchor = anchorExercises(exercises);
  return ANCHORS.map((a) => anchorStatus(a, byAnchor.get(a), workouts, bodyweightLog, now, opts));
}

/**
 * Über ring base: the average of the eight anchor levels. Unrated anchors count
 * as 0, so skipping an anchor lowers the score.
 */
export function uberLevel(statuses: AnchorStatus[]): number {
  if (statuses.length === 0) return 0;
  return statuses.reduce((sum, s) => sum + s.level, 0) / ANCHORS.length;
}
