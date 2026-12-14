// The pictures inside the rank emblems: one per anchor with the muscle in the
// accent colour, and one with the muscle in grey for an anchor without a level.
//
// They are rendered from the Z-Anatomy model by tools/icons and are licensed
// CC BY-SA 4.0; see src/assets/anchors/README.md.

import type { AnchorId } from '../core/types';

const FILES = import.meta.glob<string>('../assets/anchors/*.png', { eager: true, import: 'default' });

/** At level 0 nothing is earned yet, so the muscle stays grey. */
export function anchorIcon(anchor: AnchorId, level: number): string {
  return FILES[`../assets/anchors/${anchor}${level > 0 ? '' : '-idle'}.png`];
}
