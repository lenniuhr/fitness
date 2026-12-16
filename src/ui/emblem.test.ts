import { describe, expect, it } from 'vitest';
import { RANK_COLOURS, hexPath, ornamentColour, ornamentsFor, progressDash, softHexPath } from './emblem';

// The expected paths and transforms are the output of the approved design page
// (rank emblems "B2"), so the app draws the same emblem.

describe('emblem hexagons', () => {
  it('draws a hexagon with a point at the top, clockwise from there', () => {
    expect(hexPath(35)).toBe('M0,-35 L30.31,-17.5 L30.31,17.5 L0,35 L-30.31,17.5 L-30.31,-17.5 Z');
  });

  it('rounds the corners of the frame', () => {
    expect(softHexPath(44, 6)).toBe(
      'M-5.2,-41 Q0,-44 5.2,-41 L32.91,-25 Q38.11,-22 38.11,-16 L38.11,16 Q38.11,22 32.91,25 L5.2,41 Q0,44 -5.2,41 L-32.91,25 Q-38.11,22 -38.11,16 L-38.11,-16 Q-38.11,-22 -32.91,-25 Z',
    );
  });
});

describe('emblem colours', () => {
  it('has one flat colour set per rank', () => {
    expect(RANK_COLOURS).toHaveLength(6);
    expect(RANK_COLOURS[2]).toEqual(['#d6a93a', '#8a6516', '#f5d983']);
  });

  it('paints the ornaments halfway between base and shade', () => {
    expect(ornamentColour(1)).toBe('#7b8893');
    expect(ornamentColour(2)).toBe('#b08728');
    expect(ornamentColour(4)).toBe('#5d61c2');
  });

  it('paints Challenger ornaments ice blue, because its shade is gold', () => {
    expect(ornamentColour(5)).toBe('#5aa9c6');
  });
});

describe('emblem ornaments', () => {
  const wreath = 'translate(-51.2,-53) scale(0.2)';

  it('gives Bronze no ornament', () => {
    expect(ornamentsFor(0)).toEqual([]);
  });

  it('gives Silver the lower half of the wreath', () => {
    expect(ornamentsFor(1)).toEqual([{ art: 'laurels', transform: wreath, clip: [-64, 8, 128, 60] }]);
  });

  it('gives Gold the full wreath', () => {
    expect(ornamentsFor(2)).toEqual([{ art: 'laurels', transform: wreath }]);
  });

  it('adds a star for Platinum, a cut diamond for Diamond and a crown for Challenger', () => {
    expect(ornamentsFor(3)).toEqual([
      { art: 'laurels', transform: wreath },
      { art: 'star', transform: 'translate(0,-50) scale(0.0503125) translate(-256,-256)' },
    ]);
    expect(ornamentsFor(4)).toEqual([
      { art: 'laurels', transform: wreath },
      { art: 'gem', transform: 'translate(0,-50) scale(0.0546875) translate(-256,-256)' },
    ]);
    expect(ornamentsFor(5)).toEqual([
      { art: 'laurels', transform: wreath },
      { art: 'crown', transform: 'translate(0,-51) scale(0.073828125) translate(-256,-256)' },
    ]);
  });
});

describe('emblem progress', () => {
  it('is the fraction inside the current level along the hexagon of radius 35', () => {
    expect(progressDash(6.5)).toBeCloseTo(105, 5);
    expect(progressDash(1.25)).toBeCloseTo(52.5, 5);
  });

  it('is the whole outline at level 10', () => {
    expect(progressDash(10)).toBe(210);
  });

  it('is nothing at the start of a level', () => {
    expect(progressDash(6)).toBe(0);
    expect(progressDash(0)).toBe(0);
  });

  it('gives the part that strength alone fills in the level shown with the buff', () => {
    expect(progressDash(4.5, 4.75)).toBeCloseTo(105, 5);
    expect(progressDash(4.75, 5.25)).toBe(0);
    expect(progressDash(9.5, 10)).toBeCloseTo(105, 5);
  });
});
