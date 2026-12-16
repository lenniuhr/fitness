// The level emblems: a hexagon frame in the metal of the rank, an ornament
// behind it that grows per rank, and the progress inside the current level as a
// line in the accent colour. Around a muscle for the eight anchors, around the number for the
// main level, with the training buff in a badge below. The ranks have no names on screen: emblem and number say it all.

import { useId } from 'preact/hooks';
import type { Buff } from '../core/buff';
import { fmtBuff, fmtLevel } from '../core/format';
import { rankIndex } from '../core/levels';
import type { AnchorId } from '../core/types';
import { anchorIcon } from './anchorIcons';
import { CUT, FRAME_R, RANK_COLOURS, TRACK_R, hexPath, hexPoints, ornamentColour, ornamentsFor, progressDash, softHexPath } from './emblem';
import { Flame } from './Flame';
import { ORNAMENT_PATHS } from './ornaments';
import { inAccent } from './tint';

/** Circumradius of the dark field inside the frame. */
const FIELD_R = 38.4;

function Ornaments(props: { rank: number }) {
  const id = useId();
  const ornaments = ornamentsFor(props.rank);
  return (
    <>
      {ornaments.map((o, i) => {
        const art = <path key={o.art} d={ORNAMENT_PATHS[o.art]} transform={o.transform} fill={ornamentColour(props.rank)} />;
        if (!o.clip) return art;
        const [x, y, w, h] = o.clip;
        return (
          <g key={o.art}>
            <clipPath id={`${id}${i}`}>
              <rect x={x} y={y} width={w} height={h} />
            </clipPath>
            <g clip-path={`url(#${id}${i})`}>{art}</g>
          </g>
        );
      })}
      {/* The cut: a gap in the page colour between the frame and the ornaments behind it. */}
      {ornaments.length > 0 && <path d={softHexPath(FRAME_R + CUT, 7)} fill="var(--bg)" />}
    </>
  );
}

/** The accent is strength; `shown` adds the light end that comes from the buff. */
function Progress(props: { level: number; shown?: number; width: number }) {
  const shown = props.shown ?? props.level;
  const line = (dash: number, colour: string) =>
    dash > 2 && <path d={hexPath(TRACK_R)} stroke={colour} stroke-linecap="round" stroke-dasharray={`${dash.toFixed(2)} 999`} />;
  return (
    <g fill="none" stroke-width={props.width} stroke-linejoin="round">
      <path d={hexPath(TRACK_R)} stroke="#34363d" />
      {shown > props.level && line(progressDash(shown), 'var(--buff)')}
      {line(progressDash(props.level, shown), 'var(--accent)')}
    </g>
  );
}

/** The muscle is its own picture, with heavier lines than the exercise pictures so it reads at emblem size. */
export function AnchorEmblem(props: { anchor: AnchorId; level: number; size?: number; stale?: boolean }) {
  const size = props.size ?? 64;
  const id = useId();
  const rank = rankIndex(props.level);
  const [base, shade] = RANK_COLOURS[rank];
  return (
    <svg width={size} height={size} viewBox="-64 -64 128 128" aria-hidden="true" style={{ flexShrink: 0, opacity: props.stale ? 0.55 : 1 }}>
      <Ornaments rank={rank} />
      <path d={softHexPath(FRAME_R, 6)} fill={shade} />
      <path d={softHexPath(FRAME_R - 1, 6)} transform="translate(0,-1)" fill={base} />
      <path d={hexPath(FIELD_R)} fill="#111216" />
      <clipPath id={id}>
        <path d={hexPath(32)} />
      </clipPath>
      <image href={inAccent(anchorIcon(props.anchor, props.level))} x={-30} y={-30} width={60} height={60} clip-path={`url(#${id})`} />
      <Progress level={props.level} width={3.4} />
    </svg>
  );
}

/** Light from above, per side of the frame, clockwise from the top right. */
const SIDES = [
  { lit: true, strength: 0.55, field: '#1d1e25' },
  { lit: false, strength: 0, field: '#17181e' },
  { lit: false, strength: 0.18, field: '#121318' },
  { lit: false, strength: 0.28, field: '#0f1014' },
  { lit: false, strength: 0.1, field: '#15161b' },
  { lit: true, strength: 0.8, field: '#1a1b21' },
];

/** One flame per workout the week needs, and what the buff is worth right now. */
function BuffBadge(props: { buff: Buff; goal: number }) {
  const flame = 8.6;
  const text = props.buff.steps ? 21 : 14;
  const pad = 5.5;
  const width = props.goal * flame + text + 2 * pad;
  const y = 45.4;
  return (
    <g>
      <rect x={-width / 2} y={y - 7} width={width} height={14} rx={7} fill="#17181e" stroke="var(--bg)" stroke-width="2.4" />
      {Array.from({ length: props.goal }, (_, i) => (
        <Flame key={i} x={-width / 2 + pad + flame * (i + 0.5) - 0.8} y={y - 0.1} scale={0.72} lit={i < props.buff.done} />
      ))}
      <text x={width / 2 - pad} y={y + 3.4} text-anchor="end" class="emblem-buff num">
        {fmtBuff(props.buff.steps)}
      </text>
    </g>
  );
}

/** The main level on the Train screen, large enough to show the frame as bevelled metal. */
export function LevelEmblem(props: { level: number; strength: number; buff: Buff; goal: number }) {
  const rank = rankIndex(props.level);
  const [base, shade, light] = RANK_COLOURS[rank];
  const inner = hexPoints(FIELD_R);
  const outer = hexPoints(FRAME_R - 1);
  return (
    <svg width="252" height="236" viewBox="-63 -61 126 118" aria-hidden="true" style={{ display: 'block' }}>
      <Ornaments rank={rank} />
      <path d={softHexPath(FRAME_R, 6)} fill={shade} />
      <path d={softHexPath(FRAME_R - 0.6, 6)} transform="translate(0,-0.6)" fill={base} />
      {SIDES.map(({ lit, strength, field }, i) => {
        const next = (i + 1) % SIDES.length;
        return (
          <g key={i}>
            <path d={`M${inner[i]} L${inner[next]} L${outer[next]} L${outer[i]} Z`} fill={lit ? light : '#000'} opacity={strength} />
            <path d={`M0,0 L${inner[i]} L${inner[next]} Z`} fill={field} stroke={field} stroke-width="0.3" />
          </g>
        );
      })}
      <Progress level={props.strength} shown={props.level} width={2.6} />
      <BuffBadge buff={props.buff} goal={props.goal} />
      <text y="10" text-anchor="middle" class="emblem-level num">
        {/* "10.0" would touch the line. */}
        {props.level >= 10 ? '10' : fmtLevel(props.level)}
      </text>
    </svg>
  );
}
