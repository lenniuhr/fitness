import { describe, expect, it } from 'vitest';
import { canSplit, cleanMachines, isOn, machineOf } from './machines';
import type { Entry, Exercise } from './types';

const fly = (over: Partial<Exercise> = {}): Exercise => ({ id: 'fly', name: 'Chest Fly', primary: 'chest', secondary: [], loadType: 'machine', createdAt: '', ...over });
const two = fly({ machines: [{ id: 'a', name: 'Gym80' }, { id: 'b', name: 'Technogym' }] });
const entry = (machineId?: string): Entry => ({ id: 'e', pool: [], exerciseId: 'fly', machineId, sets: [] });

describe('machines of an exercise', () => {
  it('are offered for machines and cables, not for free weights', () => {
    expect(['machine', 'cable', 'barbell', 'dumbbell', 'bodyweight'].filter((loadType) => canSplit(fly({ loadType: loadType as Exercise['loadType'] })))).toEqual(['machine', 'cable']);
  });

  it('are never guessed for sets that name none', () => {
    expect(machineOf(two, 'b')?.name).toBe('Technogym');
    expect(machineOf(two)).toBeUndefined();
    expect(machineOf(two, 'gone')).toBeUndefined();
  });

  it('are ignored while the exercise is set to free weights, and back when it is set back', () => {
    const changed: Exercise = { ...two, loadType: 'barbell' };
    expect(canSplit(changed)).toBe(false);
    expect(machineOf(changed, 'b')).toBeUndefined();
    expect([entry(), entry('a'), entry('b')].map(isOn(changed))).toEqual([true, true, true]);
    expect(machineOf({ ...changed, loadType: 'machine' }, 'b')?.name).toBe('Technogym');
  });

  it('keep their sessions apart, also from those without a machine', () => {
    const all = [entry(), entry('gone'), entry('a'), entry('b')];
    expect(all.map(isOn(two, 'b'))).toEqual([false, false, false, true]);
    expect(all.map(isOn(two))).toEqual([true, true, false, false]);
    expect(all.map(isOn(fly()))).toEqual([true, true, true, true]);
  });
});

describe('the machine names in the editor', () => {
  it('are trimmed, and a cleared one keeps its old name', () => {
    expect(cleanMachines([{ id: 'a', name: ' ' }, { id: 'b', name: ' Technogym 2 ' }], two.machines)).toEqual([{ id: 'a', name: 'Gym80' }, { id: 'b', name: 'Technogym 2' }]);
  });
});
