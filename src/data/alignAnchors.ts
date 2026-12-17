// Each profile stores its own copy of the exercise library, so stored libraries
// have to follow when the app changes: when an anchor moves to another lift, as
// the triceps did from the bar pushdown to the lying extension, and when a new
// muscle splits off an old one, as the rear delts did from the upper back.

import type { Exercise, Settings } from '../core/types';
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

/**
 * The exercises to save so that a library from before the rear delts were a
 * muscle of their own gets them: the Face Pull moves there and the rear delt fly
 * is added. WHY not when an exercise already uses the rear delts: such a library
 * got them before the update was remembered in the settings.
 */
export function addRearDelts(stored: Exercise[], nowIso: string): Exercise[] {
  if (stored.some((e) => e.primary === 'rearDelts' || e.secondary.includes('rearDelts'))) return [];
  const seeds = seedExercises(nowIso).filter((e) => e.primary === 'rearDelts');
  return seeds.flatMap((seed) => {
    const own = stored.find((e) => e.id === seed.id);
    if (!own) return seed.id === 'ex-face-pull' ? [] : [seed];
    // Muscles the user picked themselves stay.
    return own.primary === 'upperBack' ? [{ ...own, primary: seed.primary, secondary: seed.secondary }] : [];
  });
}

/** The back extensions, which the first libraries did not have, unless the user made their own. */
function addBackExtensions(stored: Exercise[], nowIso: string): Exercise[] {
  const key = (e: Exercise) => e.name.trim().toLowerCase();
  const names = new Set(stored.map(key));
  return seedExercises(nowIso).filter((e) => e.primary === 'lowerBack' && !names.has(key(e)) && !stored.some((s) => s.id === e.id));
}

/** One-time updates in order; the settings remember how many a library already got. Only ever add to the end. */
const UPDATES = [addRearDelts, addBackExtensions];

/**
 * Everything a stored or imported library needs to fit this version of the app:
 * the exercises to save, and the settings that remember it. WHY remember: after
 * its update the library belongs to the user, so an exercise they deleted or
 * changed back must not return on the next start. The settings are part of the
 * backup, so this also holds after an import.
 */
export function alignLibrary(stored: { exercises: Exercise[]; settings: Settings }, nowIso: string): { changed: Exercise[]; settings: Settings } {
  const { exercises, settings } = stored;
  const changed = alignAnchors(exercises, nowIso);
  const open = UPDATES.slice(settings.libraryVersion ?? 0);
  if (!open.length) return { changed, settings };
  return { changed: [...changed, ...open.flatMap((update) => update(exercises, nowIso))], settings: { ...settings, libraryVersion: UPDATES.length } };
}
