// Turns what the exercise editor holds into the exercise to store.

import type { Exercise, LoadType, MuscleId } from './types';

export interface ExerciseForm {
  name: string;
  primary: MuscleId;
  secondary: MuscleId[];
  loadType: LoadType;
  /** Free text, such as the machine's brand or the gym. Empty means none. */
  note: string;
}

/**
 * The exercise to save. An anchor lift keeps its muscles and load type, because
 * the strength levels depend on them; its name and note can still change.
 */
export function applyExerciseForm(form: ExerciseForm, existing: Exercise | undefined, fresh: { id: string; createdAt: string }): Exercise {
  const muscles = { primary: form.primary, secondary: form.secondary.filter((m) => m !== form.primary), loadType: form.loadType };
  const { note: _old, ...kept } = existing ?? { ...fresh, ...muscles, name: '' };
  const note = form.note.trim();
  return { ...kept, ...(existing?.anchor ? {} : muscles), name: form.name.trim(), ...(note ? { note } : {}) };
}
