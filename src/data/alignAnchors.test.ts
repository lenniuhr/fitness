import { describe, expect, it } from 'vitest';
import { anchorExercises, STANDARDS, tierLoads } from '../core/levels';
import { ANCHORS, DEFAULT_SETTINGS, DEFAULT_STRETCHING, type Exercise } from '../core/types';
import { addMoreExercises, addRearDelts, alignAnchors, alignLibrary } from './alignAnchors';
import { seedExercises } from './seedExercises';

const NOW = '2026-12-16T12:00:00.000Z';
const OLD = '2026-12-01T12:00:00.000Z';

/** A library from before 16 Dec 2026, when the bar pushdown was the triceps anchor. */
function oldLibrary(): Exercise[] {
  return seedExercises(OLD)
    .filter((e) => e.id !== 'ex-lying-extension-ez')
    .map((e) => (e.id === 'ex-bar-pushdown' ? { ...e, anchor: 'triceps' as const, note: 'my gym' } : e));
}

describe('anchor lifts of a stored library', () => {
  it('moves the triceps anchor to the lying extension and keeps the pushdown as a normal exercise', () => {
    const changed = alignAnchors(oldLibrary(), NOW);
    expect(changed.map((e) => e.id).sort()).toEqual(['ex-bar-pushdown', 'ex-lying-extension-ez']);
    const pushdown = changed.find((e) => e.id === 'ex-bar-pushdown')!;
    expect(pushdown).not.toHaveProperty('anchor');
    expect(pushdown.note).toBe('my gym');
    expect(changed.find((e) => e.id === 'ex-lying-extension-ez')).toMatchObject({ anchor: 'triceps', loadType: 'barbell', createdAt: NOW });
  });

  it('changes nothing in a library that is up to date', () => {
    expect(alignAnchors(seedExercises(OLD), NOW)).toEqual([]);
  });

  it('leaves every anchor with exactly one exercise', () => {
    const changed = alignAnchors(oldLibrary(), NOW);
    const merged = [...oldLibrary().filter((e) => !changed.some((c) => c.id === e.id)), ...changed];
    expect(merged.filter((e) => e.anchor)).toHaveLength(ANCHORS.length);
    expect(anchorExercises(merged).get('triceps')?.id).toBe('ex-lying-extension-ez');
  });
});

describe('rear delts in a stored library', () => {
  /** A library from before the rear delts split off the upper back. */
  const before = () =>
    seedExercises(OLD)
      .filter((e) => !e.id.startsWith('ex-rear-delt-fly'))
      .map((e) => (e.id === 'ex-face-pull' ? { ...e, primary: 'upperBack' as const, secondary: ['sideDelts' as const], note: 'rope' } : e));

  it('moves the face pull there, keeps its note, and adds the fly', () => {
    const changed = addRearDelts(before(), NOW);
    expect(changed.map((e) => e.id).sort()).toEqual(['ex-face-pull', 'ex-rear-delt-fly-machine']);
    expect(changed.find((e) => e.id === 'ex-face-pull')).toMatchObject({ primary: 'rearDelts', secondary: ['upperBack', 'sideDelts'], note: 'rope', createdAt: OLD });
  });

  it('does not bring back a fly the user deleted', () => {
    expect(addRearDelts(seedExercises(OLD).filter((e) => e.id !== 'ex-rear-delt-fly-machine'), NOW)).toEqual([]);
  });

  it('does not bring back a face pull the user deleted', () => {
    expect(addRearDelts(before().filter((e) => e.id !== 'ex-face-pull'), NOW).map((e) => e.id)).toEqual(['ex-rear-delt-fly-machine']);
  });
});

describe('more exercises for a stored library', () => {
  const NEW = [
    'ex-pulldown-close',
    'ex-rear-delt-fly-cable',
    'ex-preacher-ez',
    'ex-incline-hammer-curl',
    'ex-overhead-ext-db',
    'ex-hip-adduction',
    'ex-hip-abduction',
    'ex-incline-press-machine',
    'ex-lateral-raise-cable',
    'ex-row-machine',
  ];
  /** A library from before the update, with the old name of the normal pulldown. */
  const before = () =>
    seedExercises(OLD)
      .filter((e) => !NEW.includes(e.id))
      .map((e) => (e.id === 'ex-pulldown-wide' ? { ...e, name: 'Lat Pulldown (Wide Grip)' } : e.id === 'ex-leg-press' || e.id === 'ex-back-squat' ? { ...e, secondary: e.secondary.filter((m) => m !== 'adductors') } : e));
  const change = (stored: Exercise[], id: string) => addMoreExercises(stored, NOW).find((e) => e.id === id);

  it('adds the new ones', () => {
    expect(
      addMoreExercises(before(), NOW)
        .map((e) => e.id)
        .filter((id) => NEW.includes(id))
        .sort(),
    ).toEqual([...NEW].sort());
  });

  it('adds none whose name the user already has', () => {
    const own: Exercise = { id: 'own', name: ' preacher curl (ez bar)', primary: 'biceps', secondary: [], loadType: 'barbell', createdAt: OLD };
    expect(change([...before(), own], 'ex-preacher-ez')).toBeUndefined();
  });

  it('calls the wide pulldown just Lat Pulldown and keeps the rest of it', () => {
    const stored = before().map((e) => (e.id === 'ex-pulldown-wide' ? { ...e, machines: [{ id: 'a', name: 'Gym80' }] } : e));
    expect(change(stored, 'ex-pulldown-wide')).toMatchObject({ name: 'Lat Pulldown', machines: [{ id: 'a', name: 'Gym80' }], createdAt: OLD });
  });

  it('leaves the wide pulldown alone when the user renamed it or has a Lat Pulldown', () => {
    const renamed = before().map((e) => (e.id === 'ex-pulldown-wide' ? { ...e, name: 'Regular Grip' } : e));
    expect(change(renamed, 'ex-pulldown-wide')).toBeUndefined();
    const own: Exercise = { id: 'own', name: 'Lat pulldown', primary: 'lats', secondary: [], loadType: 'cable', createdAt: OLD };
    expect(change([...before(), own], 'ex-pulldown-wide')).toBeUndefined();
  });

  it('lets the squat and the leg press train the adductors too', () => {
    expect(change(before(), 'ex-back-squat')?.secondary).toEqual(['glutes', 'adductors', 'lowerBack']);
    expect(change(before(), 'ex-leg-press')?.secondary).toEqual(['glutes', 'adductors']);
  });

  it('keeps the muscles the user chose for the leg press', () => {
    const stored = before().map((e) => (e.id === 'ex-leg-press' ? { ...e, secondary: [] } : e));
    expect(change(stored, 'ex-leg-press')).toBeUndefined();
  });

  it('changes nothing in a new library', () => {
    expect(addMoreExercises(seedExercises(OLD), NOW)).toEqual([]);
  });
});

describe('a library that already got its update', () => {
  const updated = { ...DEFAULT_SETTINGS, libraryVersion: 4 };
  const withoutRearDelts = () => seedExercises(OLD).filter((e) => e.primary !== 'rearDelts');

  it('is updated once, and remembers it', () => {
    const exercises = withoutRearDelts().filter((e) => e.primary !== 'lowerBack');
    const { changed, settings } = alignLibrary({ exercises, settings: DEFAULT_SETTINGS }, NOW);
    expect(changed.map((e) => e.id)).toEqual(['ex-rear-delt-fly-machine', 'ex-back-extension', 'ex-back-extension-machine', 'ex-rear-delt-fly-cable']);
    expect(settings).toEqual(updated);
  });

  it('gets nothing back when the user deletes every rear delt exercise', () => {
    expect(alignLibrary({ exercises: withoutRearDelts(), settings: updated }, NOW)).toEqual({ changed: [], settings: updated });
  });

  it('keeps a face pull the user set back to the upper back', () => {
    const exercises = [...withoutRearDelts(), { ...seedExercises(OLD).find((e) => e.id === 'ex-face-pull')!, primary: 'upperBack' as const, secondary: [] }];
    expect(alignLibrary({ exercises, settings: updated }, NOW).changed).toEqual([]);
  });

  it('gets only the later updates when it already has its rear delts', () => {
    const exercises = seedExercises(OLD).filter((e) => e.primary !== 'lowerBack');
    const { changed } = alignLibrary({ exercises, settings: { ...updated, libraryVersion: 1 } }, NOW);
    expect(changed.map((e) => e.id)).toEqual(['ex-back-extension', 'ex-back-extension-machine']);
  });

  it('gets no second back extension when the user already made one', () => {
    const own: Exercise = { id: 'own', name: 'lower back extension ', primary: 'lowerBack', secondary: [], loadType: 'machine', createdAt: OLD };
    const exercises = [...seedExercises(OLD).filter((e) => e.primary !== 'lowerBack'), own];
    const { changed } = alignLibrary({ exercises, settings: { ...updated, libraryVersion: 1 } }, NOW);
    expect(changed.map((e) => e.id)).toEqual(['ex-back-extension-machine']);
  });

  it('still gets anchor lifts that are missing', () => {
    const exercises = seedExercises(OLD).filter((e) => e.anchor !== 'triceps');
    expect(alignLibrary({ exercises, settings: updated }, NOW).changed.map((e) => e.anchor)).toEqual(['triceps']);
  });
});

describe('a routine of stretches from the first version', () => {
  const first = ['standing-fold', 'downward-dog', 'calf-wall', 'lying-hamstring', 'figure-four', 'seated-fold', 'childs-pose'].map((id) => ({ id, sec: 45 }));
  const after = (items: typeof first, libraryVersion = 3) =>
    alignLibrary({ exercises: seedExercises(OLD), settings: { ...DEFAULT_SETTINGS, libraryVersion, stretching: { pauseSec: 15, items, days: ['2026-12-17'] } } }, NOW).settings.stretching;

  it('becomes the new routine, with the days and the pause kept', () => {
    expect(after(first)).toEqual({ pauseSec: 15, items: DEFAULT_STRETCHING.items, days: ['2026-12-17'] });
  });

  it('stays when the user changed it', () => {
    const own = first.slice(1);
    const longer = first.map((i) => ({ ...i, sec: 60 }));
    expect([after(own).items, after(longer).items]).toEqual([own, longer]);
  });

  it('stays when the user builds it again after the update', () => {
    expect(after(first, 4).items).toEqual(first);
  });
});

describe('triceps standard', () => {
  it('asks for 49 kg at level 6 for 90 kg bodyweight, bar included', () => {
    expect(tierLoads(STANDARDS.anchors.triceps, 90)).toEqual([8, 24, 35, 49, 65, 83]);
  });
});
