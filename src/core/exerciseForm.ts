// Turns what the exercise editor holds into the exercise to store.

import { cleanMachines } from './machines';
import type { Exercise, LoadType, Machine, MuscleId } from './types';

export interface ExerciseForm {
  name: string;
  /** At least one. The first is the main muscle, the others are secondary. */
  muscles: MuscleId[];
  loadType: LoadType;
  machines: Machine[];
}

/** A tap on a muscle: a new one goes to the end, one that is in the list leaves it and the next move up. */
export const toggleMuscle = (muscles: MuscleId[], m: MuscleId): MuscleId[] => (muscles.includes(m) ? muscles.filter((x) => x !== m) : [...muscles, m]);

/**
 * The exercise to save. An anchor lift keeps its muscles and load type, because
 * the strength levels depend on them; its name and machines can still change.
 */
export function applyExerciseForm(form: ExerciseForm, existing: Exercise | undefined, fresh: { id: string; createdAt: string }): Exercise {
  const muscles = { primary: form.muscles[0], secondary: form.muscles.slice(1), loadType: form.loadType };
  const { machines: stored, ...kept } = existing ?? ({ ...fresh, ...muscles, name: '' } as Exercise);
  const machines = cleanMachines(form.machines, stored);
  return { ...kept, ...(existing?.anchor ? {} : muscles), name: form.name.trim(), ...(machines.length ? { machines } : {}) };
}
