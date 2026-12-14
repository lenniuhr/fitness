// Exercise icons generated from the muscle vector (spec "Icons"): a body
// silhouette with one shape per muscle, the primary in the accent colour,
// secondaries at half intensity, cropped to the region that matters, plus a
// small equipment glyph in the corner.
//
// The figure is drawn here from simple shapes rather than taken from an
// open-source set, which settles the licence question for now. It is a
// schematic: front view on the left half, back view on the right half of a
// 200 × 200 box. A finer open-source body can replace SHAPES later without
// touching any caller.

import { useId } from 'preact/hooks';
import { rankIndex } from '../core/levels';
import type { AnchorId, LoadType, MuscleId } from '../core/types';
import { CUT, FRAME_R, RANK_COLOURS, TRACK_R, hexPath, ornamentColour, ornamentsFor, progressDash, softHexPath } from './emblem';
import { ORNAMENT_PATHS } from './ornaments';

type Box = [number, number, number, number];
type Shape =
  | { t: 'e'; cx: number; cy: number; rx: number; ry: number }
  | { t: 'r'; x: number; y: number; w: number; h: number; r: number }
  | { t: 'p'; d: string; box: Box };

const e = (cx: number, cy: number, rx: number, ry: number): Shape => ({ t: 'e', cx, cy, rx, ry });
const r = (x: number, y: number, w: number, h: number, rr: number): Shape => ({ t: 'r', x, y, w, h, r: rr });
const p = (d: string, box: Box): Shape => ({ t: 'p', d, box });

/** Mirror helper: the right side of the body is the left side reflected at x = cx. */
const mirrorE = (cx: number, s: { cx: number; cy: number; rx: number; ry: number }) => [e(s.cx, s.cy, s.rx, s.ry), e(2 * cx - s.cx, s.cy, s.rx, s.ry)];

function silhouette(dx: number): Shape[] {
  return [
    e(50 + dx, 15, 9, 9.5),
    r(46 + dx, 23, 8, 8, 2),
    p(`M${30 + dx},32 Q${50 + dx},28 ${70 + dx},32 L${73 + dx},44 Q${70 + dx},70 ${64 + dx},98 L${36 + dx},98 Q${30 + dx},70 ${27 + dx},44 Z`, [27 + dx, 28, 73 + dx, 98]),
    r(17 + dx, 37, 11, 40, 5.5),
    r(72 + dx, 37, 11, 40, 5.5),
    r(14 + dx, 76, 10, 40, 5),
    r(76 + dx, 76, 10, 40, 5),
    e(19 + dx, 120, 4, 4.5),
    e(81 + dx, 120, 4, 4.5),
    p(`M${36 + dx},95 L${64 + dx},95 L${66 + dx},112 L${34 + dx},112 Z`, [34 + dx, 95, 66 + dx, 112]),
    r(34 + dx, 104, 15, 53, 7),
    r(51 + dx, 104, 15, 53, 7),
    r(36 + dx, 156, 11, 39, 5),
    r(53 + dx, 156, 11, 39, 5),
  ];
}

const SILHOUETTE = [...silhouette(0), ...silhouette(100)];

const SHAPES: Record<MuscleId, Shape[]> = {
  // front view (x 0–100)
  chest: [
    p('M49,36 L36,38 Q31,44 33,54 Q40,60 49,57 Z', [31, 36, 49, 60]),
    p('M51,36 L64,38 Q69,44 67,54 Q60,60 51,57 Z', [51, 36, 69, 60]),
  ],
  shoulders: mirrorE(50, { cx: 30, cy: 41, rx: 5.5, ry: 6.5 }),
  biceps: mirrorE(50, { cx: 22.5, cy: 59, rx: 4.8, ry: 12 }),
  abs: [r(42, 60, 16, 34, 5)],
  quads: mirrorE(50, { cx: 41.5, cy: 129, rx: 7, ry: 22 }),
  // both views: forearms and side delts are visible from front and back
  forearms: [...mirrorE(50, { cx: 19, cy: 94, rx: 4.5, ry: 14 }), ...mirrorE(150, { cx: 119, cy: 94, rx: 4.5, ry: 14 })],
  sideDelts: [...mirrorE(50, { cx: 22.5, cy: 42, rx: 4.5, ry: 7 }), ...mirrorE(150, { cx: 122.5, cy: 42, rx: 4.5, ry: 7 })],
  // back view (x 100–200)
  upperBack: [
    p('M150,27 L136,35 Q137,49 150,62 Q163,49 164,35 Z', [136, 27, 164, 62]),
    ...mirrorE(150, { cx: 131, cy: 41, rx: 5, ry: 6 }),
  ],
  lats: [
    p('M136,47 Q130,62 138,84 L148,89 L148,63 Z', [130, 47, 148, 89]),
    p('M164,47 Q170,62 162,84 L152,89 L152,63 Z', [152, 47, 170, 89]),
  ],
  lowerBack: [r(143, 86, 14, 12, 4)],
  triceps: mirrorE(150, { cx: 122.5, cy: 59, rx: 4.8, ry: 12 }),
  glutes: mirrorE(150, { cx: 142, cy: 108, rx: 8.5, ry: 9.5 }),
  hamstrings: mirrorE(150, { cx: 141.5, cy: 137, rx: 7, ry: 18 }),
  calves: mirrorE(150, { cx: 141.5, cy: 172, rx: 5.5, ry: 13 }),
};

function boxOf(s: Shape): Box {
  if (s.t === 'e') return [s.cx - s.rx, s.cy - s.ry, s.cx + s.rx, s.cy + s.ry];
  if (s.t === 'r') return [s.x, s.y, s.x + s.w, s.y + s.h];
  return s.box;
}

function render(s: Shape, fill: string, opacity = 1, key?: string | number) {
  if (s.t === 'e') return <ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={fill} opacity={opacity} />;
  if (s.t === 'r') return <rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill={fill} opacity={opacity} />;
  return <path key={key} d={s.d} fill={fill} opacity={opacity} />;
}

/**
 * The viewBox around the highlighted muscles, squared and padded. The crop
 * stays on the view (front or back) that shows the primary muscle: a bench
 * press icon shows the chest from the front rather than shrinking both figures
 * to fit the triceps on the back. Secondaries on the other view stay coloured
 * in the full figure but fall outside this crop.
 */
function cropBox(muscles: MuscleId[]): string {
  if (muscles.length === 0) return '0 0 200 200';
  const [primary] = muscles;
  const onBack = boxOf(SHAPES[primary][0])[0] >= 100;
  const inView = (b: Box) => (onBack ? b[0] >= 100 : b[2] <= 100);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const m of muscles)
    for (const s of SHAPES[m]) {
      const b = boxOf(s);
      if (!inView(b)) continue;
      x0 = Math.min(x0, b[0]);
      y0 = Math.min(y0, b[1]);
      x1 = Math.max(x1, b[2]);
      y1 = Math.max(y1, b[3]);
    }
  const pad = 10;
  // At least 70 units wide so a small muscle still shows enough body to read.
  const size = Math.min(200, Math.max(70, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const left = Math.min(200 - size, Math.max(0, cx - size / 2));
  const top = Math.min(200 - size, Math.max(0, cy - size / 2));
  return `${left} ${top} ${size} ${size}`;
}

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
const BASE = '#22222a';
const IDLE = '#30303a';

export function BodyIcon(props: { primary: MuscleId; secondary: MuscleId[]; loadType?: LoadType; size?: number; full?: boolean }) {
  const size = props.size ?? 44;
  const secondary = props.secondary.filter((m) => m !== props.primary);
  const viewBox = props.full ? '0 0 200 200' : cropBox([props.primary, ...secondary]);
  const others = (Object.keys(SHAPES) as MuscleId[]).filter((m) => m !== props.primary && !secondary.includes(m));
  return (
    <span class="body-icon" style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} viewBox={viewBox} aria-hidden="true" style={{ borderRadius: size > 60 ? 0 : 10, background: props.full ? 'transparent' : 'var(--surface)' }}>
        {SILHOUETTE.map((s, i) => render(s, BASE, 1, `s${i}`))}
        {others.flatMap((m) => SHAPES[m].map((s, i) => render(s, IDLE, 1, `${m}${i}`)))}
        {secondary.flatMap((m) => SHAPES[m].map((s, i) => render(s, ACCENT, 0.45, `${m}${i}`)))}
        {SHAPES[props.primary].map((s, i) => render(s, ACCENT, 1, `p${i}`))}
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

const ANCHOR_MUSCLE: Record<AnchorId, MuscleId> = {
  chest: 'chest',
  lats: 'lats',
  upperBack: 'upperBack',
  shoulders: 'shoulders',
  quads: 'quads',
  hamstrings: 'hamstrings',
  biceps: 'biceps',
  triceps: 'triceps',
};

/**
 * Rank emblems for the eight anchors (spec "Rank emblems", design B2): the
 * anchor's muscle in a hexagon frame in its rank colour, with an ornament behind
 * the frame that grows per rank. The pink outline is the progress inside the
 * current level. Divisions I and II share one emblem.
 */
export function AnchorEmblem(props: { anchor: AnchorId; level: number; size?: number; stale?: boolean }) {
  const size = props.size ?? 64;
  const id = useId();
  const muscle = ANCHOR_MUSCLE[props.anchor];
  const viewBox = cropBox(props.anchor === 'hamstrings' ? ['hamstrings', 'glutes'] : [muscle]);
  const rank = rankIndex(props.level);
  const [base, shade] = RANK_COLOURS[rank];
  const ornaments = ornamentsFor(rank);
  const dash = progressDash(props.level);
  // At level 0 nothing is earned yet, so the muscle stays grey.
  const lit = props.level > 0 ? ACCENT : '#85878f';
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
      <g clip-path={`url(#${id}f)`}>
        <svg x={-30} y={-30} width={60} height={60} viewBox={viewBox}>
          {SILHOUETTE.map((s, i) => render(s, '#26272d', 1, `s${i}`))}
          {SHAPES[muscle].map((s, i) => render(s, lit, 1, `m${i}`))}
          {props.anchor === 'hamstrings' && SHAPES.glutes.map((s, i) => render(s, lit, 0.45, `g${i}`))}
        </svg>
      </g>
      <path d={hexPath(TRACK_R)} fill="none" stroke="#34363d" stroke-width={3.4} stroke-linejoin="round" />
      {dash > 2 && (
        <path d={hexPath(TRACK_R)} fill="none" stroke={ACCENT} stroke-width={3.4} stroke-linejoin="round" stroke-linecap="round" stroke-dasharray={`${dash.toFixed(2)} 999`} />
      )}
    </svg>
  );
}
