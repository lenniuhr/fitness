// Exercise pictures: a body rendered from a 3D anatomy model (tools/icons) with
// the main muscle in the accent colour and the secondary muscles fainter,
// cropped to the region that matters.

import type { MuscleId } from '../core/types';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureFor } from './figure';
import { inAccent } from './tint';

/**
 * The picture of an exercise. Cropped to its muscles by default; with `full`
 * it shows the whole body, `size` wide, in the view of the main muscle.
 */
export function BodyIcon(props: { primary: MuscleId; secondary: MuscleId[]; size?: number; full?: boolean }) {
  const size = props.size ?? 44;
  const fig = figureFor(props.primary, props.secondary);
  const [x, y, w, h] = props.full ? [0, 0, FIGURE_WIDTH, FIGURE_HEIGHT] : fig.crop;
  const height = props.full ? Math.round((size * FIGURE_HEIGHT) / FIGURE_WIDTH) : size;
  return (
    <span class="body-icon" style={{ position: 'relative', width: size, height }}>
      <svg width={size} height={height} viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true" style={{ borderRadius: props.full ? 0 : 10, background: props.full ? 'transparent' : 'var(--surface)' }}>
        <image href={fig.body} width={FIGURE_WIDTH} height={FIGURE_HEIGHT} />
        {fig.layers.map((l) => (
          <image key={l.muscle} href={inAccent(l.url)} x={l.box[0]} y={l.box[1]} width={l.box[2]} height={l.box[3]} opacity={l.opacity} />
        ))}
      </svg>
    </span>
  );
}
