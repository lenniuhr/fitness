// Each profile stores its own copy of the exercise library, so stored libraries
// have to follow when the app changes: when an anchor moves to another lift, as
// the triceps did from the bar pushdown to the lying extension, and when a new
// muscle splits off an old one, as the rear delts did from the upper back.

import { DEFAULT_STRETCHING, type Exercise, type Settings, type Stretching } from '../core/types';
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
  const seeds = seedExercises(nowIso).filter((e) => e.id === 'ex-face-pull' || e.id === 'ex-rear-delt-fly-machine');
  return seeds.flatMap((seed) => {
    const own = stored.find((e) => e.id === seed.id);
    if (!own) return seed.id === 'ex-face-pull' ? [] : [seed];
    // Muscles the user picked themselves stay.
    return own.primary === 'upperBack' ? [{ ...own, primary: seed.primary, secondary: seed.secondary }] : [];
  });
}

/** The back extensions, which the first libraries did not have, unless the user made their own. */
function addBackExtensions(stored: Exercise[], nowIso: string): Exercise[] {
  return missing(stored, nowIso, ['ex-back-extension', 'ex-back-extension-machine']);
}

const key = (name: string) => name.trim().toLowerCase();

/** The default exercises with these ids, without those the library has by id or by name. */
function missing(stored: Exercise[], nowIso: string, ids: string[]): Exercise[] {
  const names = new Set(stored.map((e) => key(e.name)));
  return seedExercises(nowIso).filter((e) => ids.includes(e.id) && !names.has(key(e.name)) && !stored.some((s) => s.id === e.id));
}

/**
 * The exercises of December 2026: more presses, rows, pulldowns, raises, curls and leg machines, and the
 * adductors as a muscle of their own. The squat and the leg press train them too,
 * unless the user changed the muscles. The normal pulldown was called Wide Grip.
 */
export function addMoreExercises(stored: Exercise[], nowIso: string): Exercise[] {
  const added = missing(stored, nowIso, [
    'ex-incline-press-machine',
    'ex-pulldown-close',
    'ex-row-machine',
    'ex-rear-delt-fly-cable',
    'ex-lateral-raise-cable',
    'ex-incline-hammer-curl',
    'ex-preacher-ez',
    'ex-overhead-ext-db',
    'ex-hip-adduction',
    'ex-hip-abduction',
  ]);
  const seeds = new Map(seedExercises(nowIso).map((e) => [e.id, e]));
  const updated = stored.flatMap((ex) => {
    if (ex.id === 'ex-pulldown-wide') {
      const name = seeds.get(ex.id)!.name;
      return ex.name === 'Lat Pulldown (Wide Grip)' && !stored.some((e) => key(e.name) === key(name)) ? [{ ...ex, name }] : [];
    }
    if (ex.id !== 'ex-back-squat' && ex.id !== 'ex-leg-press') return [];
    const { primary, secondary } = seeds.get(ex.id)!;
    const before = secondary.filter((m) => m !== 'adductors');
    const untouched = ex.primary === primary && ex.secondary.length === before.length && before.every((m) => ex.secondary.includes(m));
    return untouched ? [{ ...ex, secondary }] : [];
  });
  return [...updated, ...added];
}

const FIRST_STRETCHES = ['standing-fold', 'downward-dog', 'calf-wall', 'lying-hamstring', 'figure-four', 'seated-fold', 'childs-pose'];

/** The first routine of stretches had two full forward folds, which strain the lower back. Only an unchanged one is replaced. */
function replaceFirstStretches(stretching: Stretching): Stretching {
  const { items } = stretching;
  const unchanged = items.length === FIRST_STRETCHES.length && items.every((i, n) => i.id === FIRST_STRETCHES[n] && i.sec === 45);
  return unchanged ? { ...stretching, items: DEFAULT_STRETCHING.items } : stretching;
}

/** One-time updates in order; the settings remember how many a library already got. Only ever add to the end. */
const UPDATES: { exercises?: (stored: Exercise[], nowIso: string) => Exercise[]; stretching?: (stored: Stretching) => Stretching }[] = [
  { exercises: addRearDelts },
  { exercises: addBackExtensions },
  { exercises: addMoreExercises },
  { stretching: replaceFirstStretches },
];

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
  return {
    changed: [...changed, ...open.flatMap((update) => update.exercises?.(exercises, nowIso) ?? [])],
    settings: {
      ...settings,
      stretching: open.reduce((s, update) => update.stretching?.(s) ?? s, settings.stretching),
      libraryVersion: UPDATES.length,
    },
  };
}
