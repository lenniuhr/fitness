import { describe, expect, it } from 'vitest';
import { applyExerciseForm, toggleMuscle, type ExerciseForm } from './exerciseForm';
import type { Exercise } from './types';

const form = (over: Partial<ExerciseForm> = {}): ExerciseForm => ({ name: 'Chest Press', muscles: ['chest', 'triceps'], loadType: 'machine', machines: [], ...over });
const fresh = { id: 'new-id', createdAt: '2026-12-14T10:00:00.000Z' };

describe('exercise form', () => {
  it('builds a new exercise, trimming the name', () => {
    expect(applyExerciseForm(form({ name: '  Chest Press ' }), undefined, fresh)).toEqual({
      id: 'new-id',
      name: 'Chest Press',
      primary: 'chest',
      secondary: ['triceps'],
      loadType: 'machine',
      createdAt: '2026-12-14T10:00:00.000Z',
    });
  });

  it('takes the first muscle as the main one and the others as secondary, in their order', () => {
    const saved = applyExerciseForm(form({ muscles: ['triceps', 'shoulders', 'chest'] }), undefined, fresh);
    expect([saved.primary, saved.secondary]).toEqual(['triceps', ['shoulders', 'chest']]);
  });

  it('keeps id, date and the details from older versions of an existing exercise', () => {
    const existing: Exercise = { id: 'e1', name: 'Chest Press', primary: 'chest', secondary: [], loadType: 'machine', note: 'old gym', createdAt: '2026-01-01T00:00:00.000Z' };
    const saved = applyExerciseForm(form(), existing, fresh);
    expect(saved.note).toBe('old gym');
    expect(saved.id).toBe('e1');
    expect(saved.createdAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('keeps the machines, and stores none for an exercise without them', () => {
    expect(applyExerciseForm(form({ machines: [{ id: 'm', name: ' Gym80 ' }] }), undefined, fresh).machines).toEqual([{ id: 'm', name: 'Gym80' }]);
    expect('machines' in applyExerciseForm(form(), undefined, fresh)).toBe(false);
  });

  it('keeps the machines when the load changes to free weights', () => {
    const machines = [{ id: 'a', name: 'Gym80' }];
    const existing = applyExerciseForm(form({ machines }), undefined, fresh);
    expect(applyExerciseForm(form({ machines, loadType: 'barbell' }), existing, fresh)).toMatchObject({ loadType: 'barbell', machines });
  });

  it('changes only name and machines of an anchor lift', () => {
    const anchor: Exercise = { id: 'a1', name: 'Barbell Bench Press', primary: 'chest', secondary: ['triceps'], loadType: 'barbell', anchor: 'chest', createdAt: '2026-01-01T00:00:00.000Z' };
    const saved = applyExerciseForm(form({ name: 'Bench', muscles: ['quads'], loadType: 'machine' }), anchor, fresh);
    expect(saved).toEqual({ ...anchor, name: 'Bench' });
  });
});

describe('tapping the muscles in order', () => {
  it('adds a muscle at the end', () => {
    expect(toggleMuscle(['chest'], 'triceps')).toEqual(['chest', 'triceps']);
  });

  it('takes a muscle out again, and the next one moves up to be the main muscle', () => {
    expect(toggleMuscle(['chest', 'triceps', 'shoulders'], 'chest')).toEqual(['triceps', 'shoulders']);
  });
});
