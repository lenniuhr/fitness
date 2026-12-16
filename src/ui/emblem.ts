// Geometry and colours of the rank emblems (spec "Rank emblems", design B2).
// The anchor's muscle sits in a hexagon frame in its rank colour, with an
// ornament behind the frame that grows per rank, every second level. Everything is drawn in a 128 × 128 box centred on 0,0.

import type { OrnamentArt } from './ornaments';

/** Per rank, lowest first: [base, shade, light]. Flat paint, no gradients. */
export const RANK_COLOURS: readonly (readonly [string, string, string])[] = [
  ['#a0613d', '#5e3420', '#d4895c'],
  ['#9aa7b3', '#5c6873', '#d5dee6'],
  ['#d6a93a', '#8a6516', '#f5d983'],
  ['#3fa69b', '#1f645d', '#86d9cf'],
  ['#7b82e6', '#3e3f9e', '#b9bdff'],
  ['#8fd8f0', '#c39a3c', '#ffffff'],
];

/** Circumradius of the frame hexagon. */
export const FRAME_R = 44;
/** Width of the dark cut that separates the frame from the ornaments behind it. */
export const CUT = 2.2;
/** Radius of the hexagon that carries the progress stroke. */
export const TRACK_R = 35;

type Point = [number, number];

const n2 = (v: number) => +v.toFixed(2);

/** Corners of a hexagon with a point at the top, clockwise from there. */
export function hexPoints(r: number): Point[] {
  return [0, 60, 120, 180, 240, 300].map((a) => {
    const rad = (a * Math.PI) / 180;
    // "+ 0" turns the -0 of the top and bottom corners into 0.
    return [n2(r * Math.sin(rad)) + 0, n2(-r * Math.cos(rad)) + 0];
  });
}

export function hexPath(r: number): string {
  return `M${hexPoints(r)
    .map((p) => p.join())
    .join(' L')} Z`;
}

/** The same hexagon with each corner rounded over `round` units of its two edges. */
export function softHexPath(r: number, round: number): string {
  const pts = hexPoints(r);
  const parts = pts.map((p, i) => {
    const before = pts[(i + pts.length - 1) % pts.length];
    const after = pts[(i + 1) % pts.length];
    const towards = (o: Point) => {
      const k = Math.min(round / Math.hypot(o[0] - p[0], o[1] - p[1]), 0.5);
      return [n2(p[0] + (o[0] - p[0]) * k), n2(p[1] + (o[1] - p[1]) * k)].join();
    };
    return `${i ? 'L' : 'M'}${towards(before)} Q${p.join()} ${towards(after)}`;
  });
  return `${parts.join(' ')} Z`;
}

function mix(a: string, b: string): string {
  const channel = (i: number) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2);
  return `#${[1, 3, 5].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Ornaments are a step darker than the frame: halfway between base and shade.
 * The top rank's shade is gold, so its ornaments get a darker ice blue instead.
 */
export function ornamentColour(rank: number): string {
  if (rank === 5) return '#5aa9c6';
  const [base, shade] = RANK_COLOURS[rank];
  return mix(base, shade);
}

export interface Ornament {
  art: OrnamentArt;
  transform: string;
  /** Only this rectangle of the ornament shows: [x, y, width, height]. */
  clip?: [number, number, number, number];
}

const WREATH = 'translate(-51.2,-53) scale(0.2)';

/** Places a 512 × 512 drawing with its centre at (cx, cy) and the given size. */
const place = (cx: number, cy: number, size: number) => `translate(${cx},${cy}) scale(${size / 512}) translate(-256,-256)`;

/**
 * What surrounds the frame: nothing at first, then the lower half of the laurel
 * wreath, then the full wreath, plus a jewel on top for the three highest ranks.
 */
export function ornamentsFor(rank: number): Ornament[] {
  if (rank <= 0) return [];
  if (rank === 1) return [{ art: 'laurels', transform: WREATH, clip: [-64, 8, 128, 60] }];
  const wreath: Ornament = { art: 'laurels', transform: WREATH };
  if (rank === 3) return [wreath, { art: 'star', transform: place(0, -50, 25.76) }];
  if (rank === 4) return [wreath, { art: 'gem', transform: place(0, -50, 28) }];
  if (rank >= 5) return [wreath, { art: 'crown', transform: place(0, -51, 37.8) }];
  return [wreath];
}

/**
 * Length of the progress stroke: how far `level` reaches into the level that is
 * shown, along the track hexagon, whose perimeter is 6 × its radius. The two
 * differ on the main level, where the buff can lift the shown level above the
 * strength.
 */
export function progressDash(level: number, shown = level): number {
  const perimeter = 6 * TRACK_R;
  // Level 10 is the end, so it shows the ninth level full, not a tenth one empty.
  const whole = Math.min(9, Math.floor(shown + 1e-9));
  return Math.min(1, Math.max(0, level - whole)) * perimeter;
}
