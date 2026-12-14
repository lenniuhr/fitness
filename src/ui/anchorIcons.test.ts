import { describe, expect, it } from 'vitest';
import { ANCHORS } from '../core/types';
import { anchorIcon } from './anchorIcons';

describe('anchor pictures', () => {
  it('has its own lit and grey picture for every anchor', () => {
    const all = ANCHORS.flatMap((a) => [anchorIcon(a, 0), anchorIcon(a, 5)]);
    for (const url of all) expect(url).toBeTruthy();
    expect(new Set(all).size).toBe(ANCHORS.length * 2);
  });

  it('stays grey until the first level is reached', () => {
    expect(anchorIcon('chest', 0)).not.toBe(anchorIcon('chest', 0.4));
    expect(anchorIcon('chest', 0.4)).toBe(anchorIcon('chest', 9.2));
  });
});
