import { describe, expect, it } from 'vitest';
import { isSwipe, REVEAL, settle, slide } from './swipe';

describe('swipe to remove', () => {
  it('only takes over a clearly sideways move, so scrolling still works', () => {
    expect(isSwipe(-12, 3)).toBe(true);
    expect(isSwipe(-12, 20)).toBe(false);
    expect(isSwipe(-4, 0)).toBe(false);
  });

  it('follows the finger to the left and never to the right of its place', () => {
    expect(slide(0, -40)).toBe(-40);
    expect(slide(0, 30)).toBe(0);
    expect(slide(-REVEAL, 30)).toBe(-REVEAL + 30);
  });

  it('gets heavy past the button instead of flying away', () => {
    expect(slide(0, -REVEAL - 60)).toBeLessThan(-REVEAL);
    expect(slide(0, -REVEAL - 60)).toBeGreaterThan(-REVEAL - 60);
  });

  it('snaps open past half of the button, and shut before', () => {
    expect(settle(-REVEAL * 0.6)).toBe(-REVEAL);
    expect(settle(-REVEAL * 0.4)).toBe(0);
  });
});
