// Actions on the running workout. Every change is saved immediately, so the
// app can be closed mid-workout (or iOS can kill it) without losing a set.

import { clock } from '../core/clock';
import { newId } from '../core/ids';
import { moved } from '../core/order';
import type { Entry, SetLog, Template, Workout } from '../core/types';
import { startRest, stopRest } from './rest';
import { activeWorkout, deleteWorkout, saveWorkout, settings, workouts } from './store';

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

/** Swapping is only allowed before the first set, so logged sets keep their exercise. */
export function pickExercise(entryId: string, exerciseId: string) {
  updateEntry(entryId, (e) => (e.sets.length > 0 ? e : { ...e, exerciseId }));
}

export function moveEntry(from: number, to: number) {
  update((w) => ({ ...w, entries: moved(w.entries, from, to) }));
}

/** Adds an exercise that is not in the routine, at the end of the list. */
export function addEntry(exerciseId: string): string {
  const id = newId();
  update((w) => ({
    ...w,
    entries: [...w.entries, { id, pool: [exerciseId], exerciseId, sets: [] }],
  }));
  return id;
}

/** Removes an exercise with its sets. */
export function removeEntry(entryId: string) {
  update((w) => ({ ...w, entries: w.entries.filter((e) => e.id !== entryId) }));
}

export interface SetInput {
  weight: number;
  reps: number;
  warmup: boolean;
}

/**
 * Logs one set and starts the rest timer. `position` is its place among the
 * logged sets, so a set that is ticked late still lands where its row is.
 * Returns the id of the new set, so the row that was ticked can point at it.
 */
export function logSet(entryId: string, input: SetInput, position: number): string | undefined {
  const entry = activeWorkout.value?.entries.find((e) => e.id === entryId);
  if (!entry?.exerciseId) return undefined;
  const set: SetLog = { id: newId(), weight: input.weight, reps: input.reps, warmup: input.warmup, loggedAt: clock.nowIso() };
  updateEntry(entryId, (e) => ({ ...e, sets: [...e.sets.slice(0, position), set, ...e.sets.slice(position)] }));
  startRest(entry.restSec ?? settings.value.defaultRestSec);
  return set.id;
}

export function updateSet(entryId: string, setId: string, patch: Partial<SetInput>) {
  updateEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));
}

export function deleteSet(entryId: string, setId: string) {
  updateEntry(entryId, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));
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
  return workouts.value.find((x) => x.id === done.id);
}

export function discardWorkout() {
  const w = activeWorkout.value;
  if (w) deleteWorkout(w.id);
  stopRest();
}
