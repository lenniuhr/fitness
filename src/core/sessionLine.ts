// One session of an exercise as a single line: the heaviest weight, then the
// reps of every set. Most sessions use one weight, so it is named only once.

import type { SetLog } from './types';

export function sessionLine(sets: SetLog[]): { weight: number; sets: { reps: number; lighter: boolean }[] } {
  const weight = Math.max(...sets.map((s) => s.weight));
  return { weight, sets: sets.map((s) => ({ reps: s.reps, lighter: s.weight < weight })) };
}
