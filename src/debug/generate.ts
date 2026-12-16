// Generates plausible training data for the debug profiles and the
// simulation. Deterministic for a given seed, so a reset profile always looks
// the same. Progression is double progression: reps climb toward the top of the
// slot's range, then the weight goes up one step and reps drop back.

import { recomputeFatigue } from '../core/fatigue';
import { DAY, HOUR } from '../core/clock';
import type { Exercise, SetLog, Template, Workout } from '../core/types';

/** Small seeded PRNG (mulberry32): same seed, same data, every reset. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LiftState {
  weight: number;
  /** Reps of the first working set last time. */
  top: number;
}

export interface GenOptions {
  fromMs: number;
  toMs: number;
  perWeek: number;
  templates: Template[];
  exercises: Exercise[];
  /** Chance per session that the first set gains a rep (0..1). */
  progression: number;
  seed: number;
  /** Starting weight per exercise id; anything missing gets a default by load type. */
  start?: Record<string, number>;
  /** Carries lift state across calls (simulation continues where history ends). */
  state?: Map<string, LiftState>;
  /** Lets a profile leave an exercise out on certain dates (e.g. no RDL after 16 Oct). */
  avoid?: (exerciseId: string, atMs: number) => boolean;
  setsPerExercise?: number;
}

/** Reps the fake lifter works between. */
const REPS_LOW = 8;
const REPS_HIGH = 12;
const STEP = { barbell: 2.5, dumbbell: 2, machine: 2.5, cable: 2.5, bodyweight: 2.5 } as const;
const DEFAULT_START = { barbell: 40, dumbbell: 12, machine: 35, cable: 25, bodyweight: 0 } as const;

let counter = 0;
function gid(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Session start times: perWeek sessions per week at roughly even gaps, in the evening. */
export function sessionTimes(fromMs: number, toMs: number, perWeek: number, rand: () => number): number[] {
  const out: number[] = [];
  const gap = (7 * DAY) / Math.max(0.5, perWeek);
  let t = fromMs;
  while (t < toMs) {
    const d = new Date(t);
    d.setHours(17 + Math.floor(rand() * 3), Math.floor(rand() * 60), 0, 0);
    if (d.getTime() >= fromMs && d.getTime() < toMs) out.push(d.getTime());
    t += gap * (0.75 + rand() * 0.5);
  }
  return out;
}

export function generateWorkouts(o: GenOptions): Workout[] {
  const rand = rng(o.seed);
  const byId = new Map(o.exercises.map((e) => [e.id, e]));
  const state = o.state ?? new Map<string, LiftState>();
  const templates = [...o.templates].sort((a, b) => a.order - b.order);
  const out: Workout[] = [];
  if (templates.length === 0) return out;
  const setsPer = o.setsPerExercise ?? 3;

  sessionTimes(o.fromMs, o.toMs, o.perWeek, rand).forEach((startMs, i) => {
    const t = templates[i % templates.length];
    let clockMs = startMs + 4 * 60_000;
    const entries = t.slots.flatMap((slot) => {
      const options = slot.exerciseIds.filter((id) => byId.has(id) && !o.avoid?.(id, startMs));
      if (options.length === 0) return [];
      // Mostly the first choice, sometimes another pool member (a busy station).
      const exId = options.length > 1 && rand() < 0.3 ? options[1 + Math.floor(rand() * (options.length - 1))] : options[0];
      const ex = byId.get(exId)!;
      const step = STEP[ex.loadType];
      const st = state.get(exId) ?? { weight: o.start?.[exId] ?? DEFAULT_START[ex.loadType], top: REPS_LOW + 1 };
      // Double progression: at the top of the range, go up a step and restart near the bottom.
      if (st.top >= REPS_HIGH) {
        st.weight += step;
        st.top = REPS_LOW + Math.floor(rand() * 2);
      } else if (rand() < o.progression) st.top += 1;
      state.set(exId, st);

      const sets: SetLog[] = [];
      if (ex.loadType === 'barbell' && rand() < 0.7) {
        sets.push({ id: gid('s'), weight: Math.max(20, Math.round((st.weight * 0.5) / step) * step), reps: 10, warmup: true, loggedAt: new Date(clockMs).toISOString() });
        clockMs += 2 * 60_000;
      }
      let reps = st.top;
      for (let k = 0; k < setsPer; k++) {
        sets.push({ id: gid('s'), weight: st.weight, reps: Math.max(1, reps), warmup: false, loggedAt: new Date(clockMs).toISOString() });
        clockMs += (2 + rand() * 1.5) * 60_000;
        reps -= 1 + Math.floor(rand() * 2);
      }
      clockMs += 60_000;
      return [{ id: gid('e'), slotId: slot.id, pool: [...slot.exerciseIds], exerciseId: exId, restSec: slot.restSec, sets }];
    });
    if (entries.length === 0) return;
    const w: Workout = {
      id: gid('w'),
      name: t.name,
      templateId: t.id,
      startedAt: new Date(startMs).toISOString(),
      finishedAt: new Date(Math.min(clockMs, startMs + 3 * HOUR)).toISOString(),
      entries,
    };
    out.push(recomputeFatigue(w, byId));
  });
  return out;
}

/** Lift state as it stands at the end of a history, so a simulation continues from it. */
export function stateFromHistory(workouts: Workout[]): Map<string, LiftState> {
  const state = new Map<string, LiftState>();
  const sorted = [...workouts].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  for (const w of sorted)
    for (const e of w.entries) {
      const first = e.sets.find((s) => !s.warmup);
      if (e.exerciseId && first) state.set(e.exerciseId, { weight: first.weight, top: first.reps });
    }
  return state;
}
