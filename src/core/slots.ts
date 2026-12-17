// A slot is one place in a routine. It holds one exercise, or several of which
// one is picked in the workout. On screen it is simply called an exercise with
// alternatives, the word "slot" stays in the code.

import type { Slot } from './types';

export function withExercise(slot: Slot, exerciseId: string, machineId?: string): Slot {
  return {
    ...slot,
    exerciseIds: [...slot.exerciseIds, exerciseId],
    ...(machineId ? { machines: { ...slot.machines, [exerciseId]: machineId } } : {}),
  };
}

export function withoutExercise(slot: Slot, exerciseId: string): Slot {
  const exerciseIds = slot.exerciseIds.filter((id) => id !== exerciseId);
  if (!slot.machines) return { ...slot, exerciseIds };
  // A machine still named here could never be deleted from the exercise.
  const { [exerciseId]: _gone, ...machines } = slot.machines;
  return { ...slot, exerciseIds, machines };
}
