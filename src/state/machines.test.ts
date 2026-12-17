import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Entry, Exercise, Template, Workout } from '../core/types';

// The store reads the address bar once when it is loaded.
vi.hoisted(() => vi.stubGlobal('location', { search: '' }));

import { addMachineTo, defaultMachine, machineChoices, machineInUse, moveOpenSets, openWorkouts } from './machines';
import { previousSets, rowsOf, toggleRow } from './setRows';
import { activeWorkout, exercises, exercisesById, templates, workouts } from './store';
import { addEntry, finishWorkout, pickExercise, pickMachine, startWorkout } from './workout';

const fly: Exercise = { id: 'fly', name: 'Fly', primary: 'chest', secondary: [], loadType: 'machine', machines: [{ id: 'a', name: 'Gym80' }, { id: 'b', name: 'Technogym' }], createdAt: '' };
const press: Exercise = { id: 'press', name: 'Press', primary: 'chest', secondary: [], loadType: 'machine', createdAt: '' };
const routine = (slots: Template['slots']): Template => ({ id: 't', name: 'Chest', order: 0, createdAt: '', slots });
const session = (day: number, weight: number, machineId?: string): Workout => {
  const at = `2026-12-0${day}T10:00:00.000Z`;
  return { id: `w${day}`, name: 'Chest', startedAt: at, finishedAt: at, entries: [{ id: `e${day}`, pool: ['fly'], exerciseId: 'fly', machineId, sets: [{ id: `s${day}`, weight, reps: 10, loggedAt: at }] }] };
};
const entry = (i = 0): Entry => activeWorkout.value!.entries[i];
const weights = () => rowsOf(activeWorkout.value!, entry()).map((r) => r.weight);

const machines = (id = 'fly') => exercisesById.value.get(id)?.machines?.map((m) => m.name);

beforeEach(() => {
  vi.setSystemTime('2026-12-11T10:00:00.000Z');
  exercises.value = [fly, press];
  templates.value = [];
  workouts.value = [session(2, 55, 'a'), session(3, 40, 'b')];
});

describe('the machine of an exercise in a workout', () => {
  it('comes from the routine', () => {
    startWorkout(routine([{ id: 's', exerciseIds: ['fly'], machines: { fly: 'b' } }]));
    expect(entry().machineId).toBe('b');
    expect(weights()).toEqual([40]);
  });

  it('comes from the routine after a choice between several exercises', () => {
    templates.value = [routine([{ id: 's', exerciseIds: ['press', 'fly'], machines: { fly: 'b' } }])];
    startWorkout(templates.value[0]);
    pickExercise(entry().id, 'fly');
    expect(entry().machineId).toBe('b');
    pickExercise(entry().id, 'press');
    expect(entry().machineId).toBeUndefined();
  });

  it('is the first one when the routine names none', () => {
    startWorkout(routine([{ id: 's', exerciseIds: ['fly'] }]));
    expect(weights()).toEqual([55]);
  });

  it('changes the suggested and the previous numbers, not the routine', () => {
    templates.value = [routine([{ id: 's', exerciseIds: ['fly'], machines: { fly: 'a' } }])];
    startWorkout(templates.value[0]);
    expect(weights()).toEqual([55]);
    pickMachine(entry().id, 'b');
    expect(weights()).toEqual([40]);
    expect(previousSets(activeWorkout.value!, entry(), fly).map((s) => s.weight)).toEqual([40]);
    expect(templates.value[0].slots[0].machines).toEqual({ fly: 'a' });
  });

  it('can be corrected after a set is ticked, and the set goes along', () => {
    startWorkout();
    addEntry('fly', 'a');
    toggleRow(entry().id, rowsOf(activeWorkout.value!, entry())[0].key);
    pickMachine(entry().id, 'b');
    expect(entry().machineId).toBe('b');
    expect(entry().sets.map((s) => s.weight)).toEqual([55]);
  });
});

describe('a new machine', () => {
  it('can be added in the middle of a workout and starts without numbers', () => {
    startWorkout();
    addEntry('fly', 'a');
    pickMachine(entry().id, addMachineTo(fly, ' Matrix '));
    expect(machines()).toEqual(['Gym80', 'Technogym', 'Matrix']);
    expect(weights()).toEqual([0, 0, 0]);
  });

  it('is the existing one when the name is already there', () => {
    expect(addMachineTo(fly, 'technogym')).toBe('b');
    expect(machines()).toEqual(['Gym80', 'Technogym']);
  });

  it('can be removed again only while nothing uses it', () => {
    templates.value = [routine([{ id: 's', exerciseIds: ['fly'], machines: { fly: 'c' } }])];
    const ex = { ...fly, machines: [...fly.machines!, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }] };
    expect(['a', 'b', 'c', 'd'].map((id) => machineInUse(ex, id))).toEqual([true, true, true, false]);
  });
});

describe('workouts from before the exercise had machines', () => {
  const plain: Exercise = { ...fly, machines: undefined };
  const now = () => exercisesById.value.get('fly')!;
  beforeEach(() => {
    exercises.value = [plain, press];
    workouts.value = [session(1, 50), session(2, 55)];
    templates.value = [routine([{ id: 's', exerciseIds: ['fly', 'press'] }])];
  });

  it('are counted, without the running one', () => {
    startWorkout();
    addEntry('fly');
    toggleRow(entry().id, rowsOf(activeWorkout.value!, entry())[0].key);
    expect(openWorkouts(now(), activeWorkout.value!.id)).toBe(2);
    expect(openWorkouts(press)).toBe(0);
  });

  it('move to the usual machine, together with the routines', () => {
    const id = addMachineTo(plain, 'Gym80');
    moveOpenSets('fly', id);
    expect(workouts.value.map((w) => w.entries[0].machineId)).toEqual([id, id]);
    expect(templates.value[0].slots[0].machines).toEqual({ fly: id });
    expect(openWorkouts(now())).toBe(0);
    startWorkout(routine([{ id: 's', exerciseIds: ['fly'] }]));
    expect(entry().machineId).toBe(id);
    expect(weights()).toEqual([55]);
  });

  it('leave sets on another machine and other exercises alone when they move', () => {
    const other = addMachineTo(plain, 'Technogym');
    workouts.value = [...workouts.value, session(3, 40, other)];
    const usual = addMachineTo(now(), 'Gym80');
    moveOpenSets('fly', usual);
    expect(workouts.value.map((w) => w.entries[0].machineId)).toEqual([usual, usual, other]);
    expect('press' in templates.value[0].slots[0].machines!).toBe(false);
  });

  it('stay a choice of their own after a no, and the routine keeps using them', () => {
    const away = addMachineTo(plain, 'Technogym');
    expect(machineChoices(now()).map((c) => c.name)).toEqual(['Technogym', 'No machine yet']);
    expect(defaultMachine(now())).toBeUndefined();
    startWorkout(routine([{ id: 's', exerciseIds: ['fly'] }]));
    expect(weights()).toEqual([55]);
    pickMachine(entry().id, away);
    expect(weights()).toEqual([0, 0, 0]);
    toggleRow(entry().id, rowsOf(activeWorkout.value!, entry())[0].key);
    finishWorkout();
    // Still open, so the next new machine asks again.
    expect(openWorkouts(now())).toBe(2);
  });
});

describe('an exercise with machines that is set to free weights', () => {
  const changed: Exercise = { ...fly, loadType: 'barbell' };
  beforeEach(() => {
    exercises.value = [changed, press];
    templates.value = [routine([{ id: 's', exerciseIds: ['fly'], machines: { fly: 'a' } }])];
  });

  it('offers no machines and continues from the last workout, whatever its machine was', () => {
    expect(machineChoices(changed)).toEqual([]);
    expect(defaultMachine(changed)).toBeUndefined();
    startWorkout(templates.value[0]);
    expect(entry().machineId).toBeUndefined();
    expect(weights()).toEqual([40]);
  });

  it('has everything back when it is set back', () => {
    startWorkout(templates.value[0]);
    toggleRow(entry().id, rowsOf(activeWorkout.value!, entry())[0].key);
    finishWorkout();
    exercises.value = [fly, press];
    expect(machineChoices(fly).map((c) => c.name)).toEqual(['Gym80', 'Technogym', 'No machine yet']);
    startWorkout(templates.value[0]);
    expect(entry().machineId).toBe('a');
    expect(weights()).toEqual([55]);
  });

  // The editor can add a machine before the changed load is saved.
  it('never counts or moves workouts that already have a machine', () => {
    expect(openWorkouts(changed)).toBe(0);
    moveOpenSets('fly', 'b');
    expect(workouts.value.map((w) => w.entries[0].machineId)).toEqual(['a', 'b']);
    expect(templates.value[0].slots[0].machines).toEqual({ fly: 'a' });
  });
});
