import { describe, expect, it } from 'vitest';
import { applyExerciseForm, type ExerciseForm } from './exerciseForm';
import type { Exercise } from './types';

const form = (over: Partial<ExerciseForm> = {}): ExerciseForm => ({ name: 'Chest Press', primary: 'chest', secondary: ['triceps'], loadType: 'machine', note: '', machines: [], ...over });
const fresh = { id: 'new-id', createdAt: '2026-12-14T10:00:00.000Z' };

describe('exercise form', () => {
  it('builds a new exercise, trimming the name and the note', () => {
    expect(applyExerciseForm(form({ name: '  Chest Press ', note: ' Technogym, gym at work  ' }), undefined, fresh)).toEqual({
      id: 'new-id',
      name: 'Chest Press',
      primary: 'chest',
      secondary: ['triceps'],
      loadType: 'machine',
      note: 'Technogym, gym at work',
      createdAt: '2026-12-14T10:00:00.000Z',
    });
  });

  it('stores no note when the field is empty', () => {
    expect('note' in applyExerciseForm(form({ note: '   ' }), undefined, fresh)).toBe(false);
  });

  it('never lists the main muscle among the secondary ones', () => {
    expect(applyExerciseForm(form({ secondary: ['chest', 'triceps'] }), undefined, fresh).secondary).toEqual(['triceps']);
  });

  it('removes the note of an existing exercise when the field is cleared', () => {
    const existing: Exercise = { id: 'e1', name: 'Chest Press', primary: 'chest', secondary: [], loadType: 'machine', note: 'old gym', createdAt: '2026-01-01T00:00:00.000Z' };
    const saved = applyExerciseForm(form({ note: '' }), existing, fresh);
    expect('note' in saved).toBe(false);
    expect(saved.id).toBe('e1');
    expect(saved.createdAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('keeps the machines, and stores none for an exercise without them', () => {
    expect(applyExerciseForm(form({ machines: [{ id: 'm', name: ' Gym80 ' }] }), undefined, fresh).machines).toEqual([{ id: 'm', name: 'Gym80' }]);
    expect('machines' in applyExerciseForm(form(), undefined, fresh)).toBe(false);
  });

  it('changes only name, note and machines of an anchor lift', () => {
    const anchor: Exercise = { id: 'a1', name: 'Barbell Bench Press', primary: 'chest', secondary: ['triceps'], loadType: 'barbell', anchor: 'chest', createdAt: '2026-01-01T00:00:00.000Z' };
    const saved = applyExerciseForm(form({ name: 'Bench', primary: 'quads', secondary: [], loadType: 'machine', note: 'rack 2' }), anchor, fresh);
    expect(saved).toEqual({ ...anchor, name: 'Bench', note: 'rack 2' });
  });
});
