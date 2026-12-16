import { describe, expect, it } from 'vitest';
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

  it('keeps the colour, and takes green for older files or a colour this version does not know', () => {
    const palette = (value?: string) => parseImport(JSON.stringify({ ...good(), settings: { palette: value } })).settings.palette;
    expect(palette('violet')).toBe('violet');
    expect(palette()).toBe('green');
    expect(palette('beige')).toBe('green');
  });
});
