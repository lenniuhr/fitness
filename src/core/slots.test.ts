import { describe, expect, it } from 'vitest';
import { withExercise, withoutExercise } from './slots';

const slot = { id: 's', exerciseIds: ['press', 'fly'], machines: { fly: 'gym80' }, restSec: 90 };

describe('the exercises to choose from at one place of a routine', () => {
  it('adds an alternative at the end, with its machine', () => {
    expect(withExercise(slot, 'cross', 'tower')).toEqual({ ...slot, exerciseIds: ['press', 'fly', 'cross'], machines: { fly: 'gym80', cross: 'tower' } });
  });

  it('names no machine when none was picked', () => {
    expect(withExercise({ id: 's', exerciseIds: [] }, 'press')).toEqual({ id: 's', exerciseIds: ['press'] });
  });

  it('forgets the machine together with the exercise, so the machine is not in use any more', () => {
    expect(withoutExercise(slot, 'fly')).toEqual({ ...slot, exerciseIds: ['press'], machines: {} });
  });
});
