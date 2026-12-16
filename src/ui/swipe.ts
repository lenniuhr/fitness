// The numbers behind "swipe left to remove", apart from the component so they
// can be tested without a touch screen. Offsets are pixels, left is negative.

/** Width of the button a swipe uncovers. */
export const REVEAL = 92;

/** A move counts as a swipe once it is clearly sideways; anything else is scrolling. */
export function isSwipe(dx: number, dy: number): boolean {
  return Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2;
}

/** Where the row sits while the finger has moved by `dx` since it rested at `start`. */
export function slide(start: number, dx: number): number {
  const x = Math.min(0, start + dx);
  // Past the button the row follows only a little, so it feels like an end stop.
  return x < -REVEAL ? -REVEAL + (x + REVEAL) * 0.25 : x;
}

/** Where the row comes to rest on release: open or shut. */
export function settle(x: number): number {
  return x < -REVEAL / 2 ? -REVEAL : 0;
}
