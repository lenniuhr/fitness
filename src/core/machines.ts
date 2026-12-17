// One exercise can be done on several machines, for example in two gyms. Their
// weights are not comparable, so numbers are only ever suggested and compared
// within one machine. Muscles, battery, history and routines stay shared.
// Sets that name no machine are "open": a group of their own, which the user is
// asked to move to a machine when adding one.

import type { Entry, Exercise, Machine } from './types';

/** Free weights are the same everywhere. An exercise that already has machines keeps them. */
export const canSplit = (ex: Exercise) => ex.loadType === 'machine' || ex.loadType === 'cable' || !!ex.machines?.length;

/** The machine behind an id; undefined for open sets. */
export const machineOf = (ex: Exercise, machineId?: string): Machine | undefined => ex.machines?.find((m) => m.id === machineId);

/** Tells for an entry of this exercise whether it was done on that machine; without one, whether it is open. */
export const isOn = (ex: Exercise, machineId?: string) => (e: Pick<Entry, 'machineId'>) => machineOf(ex, e.machineId)?.id === machineOf(ex, machineId)?.id;

/** The machines as typed in the editor; a cleared name falls back to the old one. */
export const cleanMachines = (form: Machine[], stored: Machine[] = []): Machine[] =>
  form.map((m) => ({ id: m.id, name: m.name.trim() || (stored.find((s) => s.id === m.id)?.name ?? '') })).filter((m) => m.name);
