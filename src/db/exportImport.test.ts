import { describe, expect, it } from 'vitest';
import { DEFAULT_STRETCHING } from '../core/types';
import { buildMockProfile } from '../debug/profiles';
import { buildExport, parseImport } from './exportImport';

const NOW = '2026-12-11T12:00:00.000Z';
const good = () => JSON.parse(JSON.stringify(buildExport(buildMockProfile('midworkout'), NOW)));
/** A valid backup with one thing broken. */
const broken = (damage: (file: any) => void) => {
  const file = good();
  damage(file);
  return () => parseImport(JSON.stringify(file));
};

describe('reading a backup', () => {
  it('gives back what was exported', () => {
    const file = good();
    const { format, version, exportedAt, ...data } = file;
    expect(parseImport(JSON.stringify(file))).toEqual(data);
  });

  it('refuses other files and newer formats', () => {
    expect(() => parseImport('{')).toThrow('not valid JSON');
    expect(() => parseImport('{}')).toThrow('not a Fitness export');
    expect(broken((f) => (f.version = 99))).toThrow('newer');
  });

  it('refuses damaged workouts, which would replace the data and then fail to show', () => {
    expect(broken((f) => delete f.workouts[0].entries)).toThrow('damaged');
    expect(broken((f) => delete f.workouts[0].startedAt)).toThrow('damaged');
    expect(broken((f) => delete f.workouts[0].entries[0].sets)).toThrow('damaged');
    expect(broken((f) => delete f.workouts[0].entries[0].pool)).toThrow('damaged');
    expect(broken((f) => (f.workouts[0].entries[0].sets[0].weight = '80'))).toThrow('damaged');
    expect(broken((f) => (f.workouts[0].entries[0].sets[0].loggedAt = 'yesterday'))).toThrow('damaged');
    expect(broken((f) => (f.workouts[0] = null))).toThrow();
  });

  it('refuses damaged exercises, routines and bodyweight entries', () => {
    expect(broken((f) => (f.exercises[0].primary = 'neck'))).toThrow('damaged');
    expect(broken((f) => delete f.exercises[0].secondary)).toThrow('damaged');
    expect(broken((f) => delete f.templates[0].slots)).toThrow('damaged');
    expect(broken((f) => delete f.templates[0].slots[0].exerciseIds)).toThrow('damaged');
    expect(broken((f) => (f.bodyweight[0].kg = null))).toThrow('damaged');
  });

  it('falls back to the default rest time when the settings are damaged', () => {
    const file = good();
    file.settings = { defaultRestSec: 'long' };
    expect(parseImport(JSON.stringify(file)).settings.defaultRestSec).toBe(120);
  });

  it('keeps the workouts per week, and takes 3 for older or damaged files', () => {
    const goal = (settings: object) => parseImport(JSON.stringify({ ...good(), settings })).settings;
    expect(goal({ defaultRestSec: 90, workoutsPerWeek: 4 })).toMatchObject({ defaultRestSec: 90, workoutsPerWeek: 4 });
    for (const workoutsPerWeek of [undefined, 0, 8, 2.5, '4']) expect(goal({ defaultRestSec: 90, workoutsPerWeek })).toMatchObject({ defaultRestSec: 90, workoutsPerWeek: 3 });
  });

  it('keeps the stretching, and takes the default for older or damaged files', () => {
    const read = (stretching?: unknown) => parseImport(JSON.stringify({ ...good(), settings: { stretching } })).settings.stretching;
    const mine = { pauseSec: 5, items: [{ id: 'childs-pose', sec: 60 }], days: ['2026-12-10'] };
    expect(read(mine)).toEqual(mine);
    for (const damaged of [undefined, null, [], { ...mine, pauseSec: '5' }, { ...mine, items: [{ id: 'childs-pose' }] }]) expect(read(damaged)).toEqual(DEFAULT_STRETCHING);
    expect(read({ ...mine, days: [1] })).toEqual(DEFAULT_STRETCHING);
  });

  it('keeps the mark of an updated library, and drops a damaged one', () => {
    const version = (libraryVersion?: unknown) => parseImport(JSON.stringify({ ...good(), settings: { libraryVersion } })).settings.libraryVersion;
    expect(version(1)).toBe(1);
    expect(version()).toBeUndefined();
    expect(version('1')).toBeUndefined();
  });

  it('reads sets with and without the warmup mark of older versions', () => {
    const file = (set: object) => {
      const g = good();
      const w = { id: 'w', name: 'Back', startedAt: '2026-12-11T10:00:00.000Z', entries: [{ id: 'e', pool: [], sets: [{ id: 's', weight: 20, reps: 8, loggedAt: '2026-12-11T10:01:00.000Z', ...set }] }] };
      return () => parseImport(JSON.stringify({ ...g, workouts: [w] }));
    };
    expect(file({})).not.toThrow();
    expect(file({ warmup: true })).not.toThrow();
    expect(file({ warmup: 'yes' })).toThrow();
  });

  it('keeps the machines of exercises, routines and workouts, and refuses damaged ones', () => {
    const file = (machines: unknown, slot: unknown, machineId: unknown) => {
      const g = good();
      Object.assign(g.exercises[0], { machines });
      Object.assign(g.templates[0].slots[0], { machines: slot });
      Object.assign(g.workouts[0].entries[0], { machineId });
      return () => parseImport(JSON.stringify(g));
    };
    const list = [{ id: 'm', name: 'Gym80' }];
    const read = file(list, { x: 'm' }, 'm')();
    expect([read.exercises[0].machines, read.templates[0].slots[0].machines, read.workouts[0].entries[0].machineId]).toEqual([list, { x: 'm' }, 'm']);
    expect(file('Gym80', undefined, undefined)).toThrow('damaged');
    expect(file(list, ['m'], undefined)).toThrow('damaged');
    expect(file(list, { x: 1 }, undefined)).toThrow('damaged');
    expect(file(list, undefined, 5)).toThrow('damaged');
  });

  it('keeps the colour, and takes blue for older files or a colour this version does not know', () => {
    const palette = (value?: string) => parseImport(JSON.stringify({ ...good(), settings: { palette: value } })).settings.palette;
    expect(palette('violet')).toBe('violet');
    expect(palette()).toBe('blue');
    expect(palette('beige')).toBe('blue');
  });
});
