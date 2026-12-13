// The main level as a wheel: one wedge per anchor lift, ten rings from the
// middle outwards, one ring per level. The average sits in the centre, so the
// wheel shows at a glance what it is made of and which muscle holds it back,
// without a sentence explaining it. The ring being worked on fills along its arc.

import { fmtLevel } from '../core/format';
import { tierName, type AnchorStatus } from '../core/levels';
import type { AnchorId } from '../core/types';

const W = 382;
const H = 300;
const CX = W / 2;
const CY = H / 2;
/** Radius of the hole that holds the number. */
const HOLE = 56;
const PITCH = 7.4;
const THICK = 5.2;
const LABEL_R = HOLE + 10 * PITCH + 10;
/** Space between two wedges in px, constant at every radius so the gaps run parallel. */
const GAP = 5;

/** Shorter than ANCHOR_LABELS, because the side labels have about 60 px. */
const SHORT: Record<AnchorId, string> = {
  chest: 'Chest',
  lats: 'Lats',
  upperBack: 'Upper back',
  shoulders: 'Shoulders',
  quads: 'Quads',
  hamstrings: 'Hams',
  biceps: 'Biceps',
  triceps: 'Triceps',
};

/** Angles run clockwise from the top. */
const point = (r: number, a: number) => `${(CX + r * Math.sin(a)).toFixed(2)},${(CY - r * Math.cos(a)).toFixed(2)}`;
const arc = (r: number, from: number, to: number) => `M${point(r, from)} A${r},${r} 0 0 1 ${point(r, to)}`;

export function LevelWheel(props: { level: number; anchors: AnchorStatus[] }) {
  const step = (2 * Math.PI) / props.anchors.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="level-wheel" role="img" aria-label={`Level ${fmtLevel(props.level)}, ${tierName(props.level)}`}>
      {props.anchors.map((s, n) => {
        // Half a step of offset puts four wedges on each side, so no label sits
        // at the very left or right where the space is smallest.
        const mid = (n + 0.5) * step;
        const right = Math.sin(mid) > 0;
        return (
          <g key={s.anchor}>
            {Array.from({ length: 10 }, (_, i) => {
              const r = HOLE + (i + 0.5) * PITCH;
              const half = step / 2 - GAP / 2 / r;
              const fill = Math.max(0, Math.min(1, s.level - i));
              return (
                <g key={i} fill="none" stroke-width={THICK}>
                  <path d={arc(r, mid - half, mid + half)} stroke="var(--surface-2)" />
                  {fill > 0.01 && (
                    <path
                      d={arc(r, mid - half, mid - half + 2 * half * fill)}
                      stroke="var(--accent)"
                      // Brighter towards the outside: higher levels glow more. Stale anchors dim like in the list.
                      opacity={(0.4 + 0.06 * (i + 1)) * (s.stale ? 0.4 : 1)}
                    />
                  )}
                </g>
              );
            })}
            <text x={point(LABEL_R, mid).split(',')[0]} y={point(LABEL_R, mid).split(',')[1]} text-anchor={right ? 'start' : 'end'} dominant-baseline="middle" class="wheel-label">
              {SHORT[s.anchor]}
            </text>
          </g>
        );
      })}
      <text x={CX} y={CY + 6} text-anchor="middle" class="wheel-level num">
        {fmtLevel(props.level)}
      </text>
      <text x={CX} y={CY + 25} text-anchor="middle" class="wheel-tier">
        {tierName(props.level)}
      </text>
    </svg>
  );
}
