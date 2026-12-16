// The anchor lifts are fixed by the app, but each profile stores its own copy of
// the exercise library. When an anchor moves to another lift, as the triceps did
// from the bar pushdown to the lying extension, stored libraries have to follow.

import type { Exercise } from '../core/types';
import { seedExercises } from './seedExercises';

/**
 * The exercises to save so that a stored library has today's anchor lifts:
 * missing ones are added, and a lift that is no longer an anchor becomes a
 * normal exercise. Names, notes and history stay as they are.
 */
export function alignAnchors(stored: Exercise[], nowIso: string): Exercise[] {
  const anchors = new Map(seedExercises(nowIso).flatMap((e) => (e.anchor ? [[e.id, e] as const] : [])));
  const changed: Exercise[] = [];
  for (const ex of stored) {
    const anchor = anchors.get(ex.id)?.anchor;
    if (ex.anchor === anchor) continue;
    const { anchor: _old, ...rest } = ex;
    changed.push(anchor ? { ...rest, anchor } : rest);
  }
  const ids = new Set(stored.map((e) => e.id));
  for (const [id, seed] of anchors) if (!ids.has(id)) changed.push(seed);
  return changed;
}
