import { describe, expect, it } from 'vitest';
import { endAt } from './endTime';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();

describe('a typed end time', () => {
  it('is on the day of the start', () => {
    expect(endAt(at(11, 18), '19:15')).toBe(at(11, 19, 15));
  });

  it('is on the next day when the workout went past midnight', () => {
    expect(endAt(at(11, 23, 10), '00:30')).toBe(at(12, 0, 30));
  });

  it('is refused shortly before the start, where the next day would mean a workout of almost 24 hours', () => {
    expect(endAt(at(11, 18), '17:50')).toBeUndefined();
  });

  it('is refused when it is no time', () => {
    expect(endAt(at(11, 18), '')).toBeUndefined();
  });
});
