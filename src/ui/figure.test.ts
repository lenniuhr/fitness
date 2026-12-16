import { describe, expect, it } from 'vitest';
import { MUSCLES } from '../core/types';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureFor } from './figure';
import { repaint } from './tint';

const inside = (inner: number[], outer: number[]) =>
  inner[0] >= outer[0] && inner[1] >= outer[1] && inner[0] + inner[2] <= outer[0] + outer[2] && inner[1] + inner[3] <= outer[1] + outer[3];

describe('exercise figure', () => {
  it('shows every muscle as the main muscle, in colour and inside the crop', () => {
    for (const m of MUSCLES) {
      const fig = figureFor(m, []);
      expect(fig.body).toBeTruthy();
      expect(fig.layers).toHaveLength(1);
      expect(fig.layers[0]).toMatchObject({ muscle: m, opacity: 1 });
      expect(fig.layers[0].url).toBeTruthy();
      expect(fig.crop[2]).toBe(fig.crop[3]);
    }
  });

  it('picks the view from the main muscle', () => {
    expect(figureFor('chest', ['triceps']).view).toBe('front');
    expect(figureFor('triceps', ['chest']).view).toBe('back');
  });

  it('draws secondary muscles fainter, below the main one, and leaves out those the view cannot show', () => {
    const bench = figureFor('chest', ['shoulders', 'triceps', 'chest']);
    expect(bench.layers.map((l) => [l.muscle, l.opacity])).toEqual([
      ['shoulders', 0.55],
      ['chest', 1],
    ]);
  });

  it('keeps the whole main muscle in the crop', () => {
    for (const m of ['chest', 'abs', 'quads', 'lats', 'glutes', 'calves'] as const) {
      const fig = figureFor(m, []);
      expect(inside(fig.layers[0].box, fig.crop)).toBe(true);
    }
  });

  it('shows one arm, not both, for arm and shoulder muscles', () => {
    for (const m of ['biceps', 'triceps', 'forearms', 'shoulders', 'sideDelts', 'rearDelts'] as const) {
      const [x, , size] = figureFor(m, []).crop;
      expect(x + size / 2).toBeLessThan(FIGURE_WIDTH / 2);
      expect(size).toBeLessThan(FIGURE_WIDTH * 0.7);
    }
  });

  it('does not shrink the main muscle to fit secondaries far away', () => {
    const alone = figureFor('hamstrings', []).crop[2];
    const withFar = figureFor('hamstrings', ['glutes', 'upperBack', 'forearms']).crop[2];
    expect(withFar).toBeGreaterThanOrEqual(alone);
    expect(withFar).toBeLessThanOrEqual(Math.ceil(alone * 1.5)); // crops are whole pixels
    expect(withFar).toBeLessThan(FIGURE_HEIGHT);
  });
});

describe('pictures in the chosen colour', () => {
  const paint = (rgba: number[], colour: string) => [...repaint(new Uint8ClampedArray(rgba), colour)];

  it('turns the painted magenta into exactly that colour', () => {
    expect(paint([255, 46, 136, 255], '#4c9dff')).toEqual([0x4c, 0x9d, 0xff, 255]);
    expect(paint([255, 46, 136, 255], '#ff2e88')).toEqual([255, 46, 136, 255]);
  });

  it('keeps the shade of a muscle darker than its light', () => {
    const [, light] = paint([0xff, 0x47, 0x97, 255], '#34d17b');
    const [, shade] = paint([0xc8, 0x1c, 0x6a, 255], '#34d17b');
    expect(shade).toBeLessThan(light);
  });

  it('leaves the body, the lines and empty pixels alone', () => {
    const rest = [0x44, 0x46, 0x50, 255, 0x0b, 0x0b, 0x0f, 255, 0, 0, 0, 0];
    expect(paint(rest, '#34d17b')).toEqual(rest);
  });
});
