// Machines of an exercise, seen from the stored data.

import { batch } from '@preact/signals';
import { newId } from '../core/ids';
import { canSplit, storedMachine } from '../core/machines';
import type { Exercise, Workout } from '../core/types';
import { exercisesById, saveExercise, saveTemplate, saveWorkout, templates, workouts } from './store';

const isOpen = (ex: Exercise) => (e: Workout['entries'][number]) => e.exerciseId === ex.id && !storedMachine(ex, e.machineId);

/** How many workouts hold open sets of this exercise, leaving out the one being changed. */
export const openWorkouts = (ex: Exercise, exceptId?: string): number =>
  workouts.value.filter((w) => w.id !== exceptId && w.entries.some((e) => isOpen(ex)(e) && e.sets.length > 0)).length;

/** What to choose from: the machines, and the open sets while there are any. Nothing for free weights. */
export function machineChoices(ex: Exercise): { id?: string; name: string }[] {
  if (!canSplit(ex)) return [];
  return [...(ex.machines ?? []), ...(openWorkouts(ex) > 0 ? [{ name: 'No machine yet' }] : [])];
}

/** The machine when a routine names none. WHY none while open sets remain: their numbers are the ones the user is used to. */
export const defaultMachine = (ex: Exercise): string | undefined => (!canSplit(ex) || openWorkouts(ex) > 0 ? undefined : ex.machines?.[0]?.id);

/** Saves a new machine and returns its id, or the id of the one that already has this name. */
export function addMachineTo(ex: Exercise, name: string): string {
  const wanted = name.trim();
  const known = ex.machines?.find((m) => m.name.toLowerCase() === wanted.toLowerCase());
  if (known) return known.id;
  const id = newId();
  saveExercise({ ...ex, machines: [...(ex.machines ?? []), { id, name: wanted }] });
  return id;
}

/** Moves every open set of an exercise to a machine, and lets the routines that name none use it. */
export function moveOpenSets(exerciseId: string, machineId: string) {
  const ex = exercisesById.value.get(exerciseId);
  if (!ex) return;
  const open = isOpen(ex);
  batch(() => {
    for (const w of workouts.value) if (w.entries.some(open)) saveWorkout({ ...w, entries: w.entries.map((e) => (open(e) ? { ...e, machineId } : e)) });
    for (const t of templates.value) {
      const slots = t.slots.map((s) => (s.exerciseIds.includes(ex.id) && !storedMachine(ex, s.machines?.[ex.id]) ? { ...s, machines: { ...s.machines, [ex.id]: machineId } } : s));
      if (slots.some((s, i) => s !== t.slots[i])) saveTemplate({ ...t, slots });
    }
  });
}

/** A machine can only be removed while no workout and no routine uses it. */
export function machineInUse(ex: Exercise, machineId: string): boolean {
  return (
    workouts.value.some((w) => w.entries.some((e) => e.exerciseId === ex.id && e.machineId === machineId)) ||
    templates.value.some((t) => t.slots.some((s) => s.machines?.[ex.id] === machineId))
  );
}
