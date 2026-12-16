// Actions on the running workout. Every change is saved immediately, so the
// app can be closed mid-workout (or iOS can kill it) without losing a set.

import { clock } from '../core/clock';
import { preFatigue, recomputeFatigue } from '../core/fatigue';
import { newId } from '../core/ids';
import type { Entry, SetLog, Template, Workout } from '../core/types';
import { startRest, stopRest } from './rest';
import { activeWorkout, deleteWorkout, exercisesById, saveWorkout, settings } from './store';

export function startWorkout(template?: Template): Workout {
  const existing = activeWorkout.value;
  if (existing) return existing;
  const w: Workout = {
    id: newId(),
    name: template?.name ?? 'Workout',
    templateId: template?.id,
    startedAt: clock.nowIso(),
    entries: (template?.slots ?? []).map((slot) => ({
      id: newId(),
      slotId: slot.id,
      pool: [...slot.exerciseIds],
      // A pool of one needs no choice; larger pools wait for a pick, because the
      // choice depends on which station is free today.
      exerciseId: slot.exerciseIds.length === 1 ? slot.exerciseIds[0] : undefined,
      restSec: slot.restSec,
      sets: [],
    })),
  };
  saveWorkout(w);
  return w;
}

function update(fn: (w: Workout) => Workout) {
  const w = activeWorkout.value;
  if (w) saveWorkout(fn(w));
}

function updateEntry(entryId: string, fn: (e: Entry) => Entry) {
  update((w) => ({ ...w, entries: w.entries.map((e) => (e.id === entryId ? fn(e) : e)) }));
}

export function renameWorkout(name: string) {
  update((w) => ({ ...w, name }));
}

/** Swapping is only allowed before the first set, so logged sets keep their exercise. */
export function pickExercise(entryId: string, exerciseId: string) {
  updateEntry(entryId, (e) => (e.sets.length > 0 ? e : { ...e, exerciseId, fatigueScore: undefined, fatigueBucket: undefined }));
}

export function moveEntry(from: number, to: number) {
  update((w) => {
    const entries = [...w.entries];
    const [item] = entries.splice(from, 1);
    entries.splice(to, 0, item);
    return { ...w, entries };
  });
}

/** Adds an exercise that is not in the plan, at the end of the list. */
export function addEntry(exerciseId: string): string {
  const id = newId();
  update((w) => ({
    ...w,
    entries: [...w.entries, { id, pool: [exerciseId], exerciseId, sets: [] }],
  }));
  return id;
}

/** Removes an exercise with its sets. What came after it is less tired then, so the scores are taken again. */
export function removeEntry(entryId: string) {
  update((w) => {
    const next = { ...w, entries: w.entries.filter((e) => e.id !== entryId) };
    return w.entries.some((e) => e.id === entryId && e.sets.length > 0) ? recomputeFatigue(next, exercisesById.value) : next;
  });
}

export interface SetInput {
  weight: number;
  reps: number;
  warmup: boolean;
}

/**
 * Logs one set. The first set of an entry fixes its pre-fatigue score from
 * everything logged before it in this workout; the score is stored raw so the
 * buckets can be re-cut later. Every logged set starts the rest timer.
 * Returns the id of the new set, so the row that was ticked can point at it.
 */
export function logSet(entryId: string, input: SetInput): string | undefined {
  const w = activeWorkout.value;
  const entry = w?.entries.find((e) => e.id === entryId);
  if (!w || !entry?.exerciseId) return undefined;
  const ex = exercisesById.value.get(entry.exerciseId);
  if (!ex) return undefined;
  const nowIso = clock.nowIso();
  let { fatigueScore, fatigueBucket } = entry;
  if (entry.sets.length === 0) {
    const f = preFatigue(w, entry, ex, exercisesById.value, nowIso);
    fatigueScore = f.score;
    fatigueBucket = f.bucket;
  }
  const set: SetLog = {
    id: newId(),
    weight: input.weight,
    reps: input.reps,
    warmup: input.warmup,
    loggedAt: nowIso,
  };
  updateEntry(entryId, (e) => ({ ...e, fatigueScore, fatigueBucket, sets: [...e.sets, set] }));
  startRest(entry.restSec ?? settings.value.defaultRestSec);
  return set.id;
}

export function updateSet(entryId: string, setId: string, patch: Partial<SetInput>) {
  updateEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
}

export function deleteSet(entryId: string, setId: string) {
  updateEntry(entryId, (e) => {
    const sets = e.sets.filter((s) => s.id !== setId);
    // An entry with no sets left is "not started" again: its score is re-taken at the next first set.
    return sets.length ? { ...e, sets } : { ...e, sets, fatigueScore: undefined, fatigueBucket: undefined };
  });
}

/** Finishes the workout. Unstarted slots are dropped: history only holds what was done. */
export function finishWorkout(): Workout | undefined {
  const w = activeWorkout.value;
  if (!w) return undefined;
  const done: Workout = { ...w, finishedAt: clock.nowIso(), entries: w.entries.filter((e) => e.sets.length > 0) };
  if (done.entries.length === 0) {
    deleteWorkout(w.id);
    stopRest();
    return undefined;
  }
  saveWorkout(done);
  stopRest();
  return done;
}

export function discardWorkout() {
  const w = activeWorkout.value;
  if (w) deleteWorkout(w.id);
  stopRest();
}
