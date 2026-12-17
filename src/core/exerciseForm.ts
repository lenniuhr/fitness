// Turns what the exercise editor holds into the exercise to store.

import { cleanMachines } from './machines';
import type { Exercise, LoadType, Machine, MuscleId } from './types';

export interface ExerciseForm {
  name: string;
  primary: MuscleId;
  secondary: MuscleId[];
  loadType: LoadType;
  /** Free text, such as the seat height. Empty means none. */
  note: string;
  machines: Machine[];
}

/**
 * The exercise to save. An anchor lift keeps its muscles and load type, because
 * the strength levels depend on them; its name, note and machines can still change.
 */
export function applyExerciseForm(form: ExerciseForm, existing: Exercise | undefined, fresh: { id: string; createdAt: string }): Exercise {
  const muscles = { primary: form.primary, secondary: form.secondary.filter((m) => m !== form.primary), loadType: form.loadType };
  const { note: _note, machines: stored, ...kept } = existing ?? ({ ...fresh, ...muscles, name: '' } as Exercise);
  const note = form.note.trim();
  const machines = cleanMachines(form.machines, stored);
  return { ...kept, ...(existing?.anchor ? {} : muscles), name: form.name.trim(), ...(note ? { note } : {}), ...(machines.length ? { machines } : {}) };
}
