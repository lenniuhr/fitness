// Exercise pictures and rank emblems. Both show a body rendered from a 3D
// anatomy model (tools/icons): an exercise picture colours the main muscle
// in the accent colour and the secondary muscles fainter, cropped to the
// region that matters, plus a small equipment glyph in the corner.

import { useId } from 'preact/hooks';
import { rankIndex } from '../core/levels';
import type { AnchorId, LoadType, MuscleId } from '../core/types';
import { anchorIcon } from './anchorIcons';
import { CUT, FRAME_R, RANK_COLOURS, TRACK_R, hexPath, ornamentColour, ornamentsFor, progressDash, softHexPath } from './emblem';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureFor } from './figure';
import { ORNAMENT_PATHS } from './ornaments';

const GLYPHS: Record<LoadType, string> = {
  barbell: 'M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8',
  dumbbell: 'M8 12h8M5 9v6M8 7v10M16 7v10M19 9v6',
  cable: 'M12 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 9v10M8.5 19h7',
  machine: 'M6 4h12v16H6zM6 9h12M6 14h12',
  bodyweight: 'M12 2.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M12 8v7M7 11h10M12 15l-3 6M12 15l3 6',
};

export function EquipmentGlyph(props: { loadType: LoadType; size?: number }) {
  const size = props.size ?? 14;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={2.2} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={GLYPHS[props.loadType]} />
    </svg>
  );
}

const ACCENT = 'var(--accent)';

/**
 * The picture of an exercise. Cropped to its muscles by default; with `full`
 * it shows the whole body, `size` wide, in the view of the main muscle.
 */
export function BodyIcon(props: { primary: MuscleId; secondary: MuscleId[]; loadType?: LoadType; size?: number; full?: boolean }) {
  const size = props.size ?? 44;
  const fig = figureFor(props.primary, props.secondary);
  const [x, y, w, h] = props.full ? [0, 0, FIGURE_WIDTH, FIGURE_HEIGHT] : fig.crop;
  const height = props.full ? Math.round((size * FIGURE_HEIGHT) / FIGURE_WIDTH) : size;
  return (
    <span class="body-icon" style={{ position: 'relative', width: size, height }}>
      <svg width={size} height={height} viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true" style={{ borderRadius: props.full ? 0 : 10, background: props.full ? 'transparent' : 'var(--surface)' }}>
        <image href={fig.body} width={FIGURE_WIDTH} height={FIGURE_HEIGHT} />
        {fig.layers.map((l) => (
          <image key={l.muscle} href={l.url} x={l.box[0]} y={l.box[1]} width={l.box[2]} height={l.box[3]} opacity={l.opacity} />
        ))}
      </svg>
      {props.loadType && !props.full && (
        <span
          style={{
            position: 'absolute',
            right: -3,
            bottom: -3,
            width: Math.max(16, size * 0.38),
            height: Math.max(16, size * 0.38),
            borderRadius: '50%',
            background: 'var(--bg)',
            border: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--muted)',
          }}
        >
          <EquipmentGlyph loadType={props.loadType} size={Math.max(10, size * 0.24)} />
        </span>
      )}
    </span>
  );
}

/**
 * Rank emblems for the eight anchors (spec "Rank emblems", design B2): the
 * anchor's muscle in a hexagon frame in its rank colour, with an ornament behind
 * the frame that grows per rank. The pink outline is the progress inside the
 * current level. Divisions I and II share one emblem. The muscle is its own
 * picture, with heavier lines than the exercise pictures so it reads at emblem size.
 */
export function AnchorEmblem(props: { anchor: AnchorId; level: number; size?: number; stale?: boolean }) {
  const size = props.size ?? 64;
  const id = useId();
  const rank = rankIndex(props.level);
  const [base, shade] = RANK_COLOURS[rank];
  const ornaments = ornamentsFor(rank);
  const dash = progressDash(props.level);
  return (
    <svg width={size} height={size} viewBox="-64 -64 128 128" aria-hidden="true" style={{ flexShrink: 0, opacity: props.stale ? 0.55 : 1 }}>
      <clipPath id={`${id}f`}>
        <path d={hexPath(32)} />
      </clipPath>
      {ornaments.map((o, i) => {
        const art = <path key={o.art} d={ORNAMENT_PATHS[o.art]} transform={o.transform} fill={ornamentColour(rank)} />;
        if (!o.clip) return art;
        const [x, y, w, h] = o.clip;
        return (
          <g key={o.art}>
            <clipPath id={`${id}o${i}`}>
              <rect x={x} y={y} width={w} height={h} />
            </clipPath>
            <g clip-path={`url(#${id}o${i})`}>{art}</g>
          </g>
        );
      })}
      {/* The cut: a gap in the page colour between the frame and the ornaments behind it. */}
      {ornaments.length > 0 && <path d={softHexPath(FRAME_R + CUT, 7)} fill="var(--bg)" />}
      <path d={softHexPath(FRAME_R, 6)} fill={shade} />
      <path d={softHexPath(FRAME_R - 1, 6)} transform="translate(0,-1)" fill={base} />
      <path d={hexPath(38.4)} fill="#111216" />
      <image href={anchorIcon(props.anchor, props.level)} x={-30} y={-30} width={60} height={60} clip-path={`url(#${id}f)`} />
      <path d={hexPath(TRACK_R)} fill="none" stroke="#34363d" stroke-width={3.4} stroke-linejoin="round" />
      {dash > 2 && (
        <path d={hexPath(TRACK_R)} fill="none" stroke={ACCENT} stroke-width={3.4} stroke-linejoin="round" stroke-linecap="round" stroke-dasharray={`${dash.toFixed(2)} 999`} />
      )}
    </svg>
  );
}
