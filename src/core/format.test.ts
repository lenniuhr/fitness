import { describe, expect, it } from 'vitest';
import { fmtBuff, fmtDuration, parseRest } from './format';

describe('typed rest time', () => {
  it('reads minutes and seconds', () => {
    expect(parseRest('2:30')).toBe(150);
    expect(parseRest('0:45')).toBe(45);
  });
  it('reads a small number as minutes, because nobody rests for 3 seconds', () => {
    expect(parseRest('3')).toBe(180);
    expect(parseRest('2,5')).toBe(150);
    expect(parseRest('1.5')).toBe(90);
  });
  it('reads a larger number as seconds', () => {
    expect(parseRest('90')).toBe(90);
    expect(parseRest('15')).toBe(15);
  });
  it('keeps zero as no rest and ignores anything else', () => {
    expect(parseRest('0')).toBe(0);
    expect(parseRest('')).toBeUndefined();
    expect(parseRest('abc')).toBeUndefined();
  });
});

describe('the training buff', () => {
  it('shows tenths of a level, and a plain zero', () => {
    expect([0, 1, 3, 5].map(fmtBuff)).toEqual(['+0', '+0.1', '+0.3', '+0.5']);
  });
});

describe('a time in hours and minutes', () => {
  it('leaves out what is zero', () => {
    expect([0, 45, 60, 177, 59.6].map(fmtDuration)).toEqual(['0 min', '45 min', '1 h', '2 h 57 min', '1 h']);
  });
});
