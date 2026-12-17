// One exercise can be done on several machines, for example in two gyms. Their
// weights are not comparable, so numbers are only ever suggested and compared
// within one machine. Muscles, battery, history and routines stay shared.
// Sets that name no machine are "open": a group of their own, which the user is
// asked to move to a machine when adding one.

import type { Entry, Exercise, Machine } from './types';

/**
 * Free weights are the same everywhere. Cables differ only by their pulleys,
 * a factor of two that the user converts while logging.
 */
export const canSplit = (ex: Pick<Exercise, 'loadType'>) => ex.loadType === 'machine';

/**
 * The machine behind an id, also while the exercise is set to another load.
 * WHY: its machines and the ids in its sets are kept then, so that setting the
 * load back brings everything back. Only for changing the data.
 */
export const storedMachine = (ex: Exercise, machineId?: string): Machine | undefined => ex.machines?.find((m) => m.id === machineId);

/** The machine to show and compare by; undefined for open sets and for every other load. */
export const machineOf = (ex: Exercise, machineId?: string): Machine | undefined => (canSplit(ex) ? storedMachine(ex, machineId) : undefined);

/** Tells for an entry of this exercise whether it was done on that machine; without one, whether it is open. */
export const isOn = (ex: Exercise, machineId?: string) => (e: Pick<Entry, 'machineId'>) => machineOf(ex, e.machineId)?.id === machineOf(ex, machineId)?.id;

/** The machines as typed in the editor; a cleared name falls back to the old one. */
export const cleanMachines = (form: Machine[], stored: Machine[] = []): Machine[] =>
  form.map((m) => ({ id: m.id, name: m.name.trim() || (stored.find((s) => s.id === m.id)?.name ?? '') })).filter((m) => m.name);
