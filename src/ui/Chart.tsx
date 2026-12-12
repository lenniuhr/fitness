// One-series line chart for an exercise's best set over time. Thin 2px line,
// 8px markers, recessive grid, no legend (one series, the title names it), and
// a crosshair with a value readout on hover or touch, because a chart without
// a way to read exact values forces guessing.

import { useState } from 'preact/hooks';
import { fmtKg, fmtShortDate } from '../core/format';

export interface ChartPoint {
  t: number;
  y: number;
  detail: string;
}

const W = 340;
const H = 170;
const PAD = { l: 34, r: 12, t: 26, b: 22 };

export function LineChart(props: { points: ChartPoint[]; unit: string }) {
  const pts = [...props.points].sort((a, b) => a.t - b.t);
  const [hover, setHover] = useState<number | null>(null);
  if (pts.length === 0) return <div class="empty small">No working sets yet.</div>;

  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const ys = pts.map((p) => p.y);
  let yMin = Math.min(...ys);
  let yMax = Math.max(...ys);
  // Pad the y range so a flat line sits mid-chart and small changes stay visible.
  const span = Math.max(yMax - yMin, Math.max(2, yMax * 0.05));
  yMin = Math.max(0, yMin - span * 0.2);
  yMax = yMax + span * 0.2;
  const x = (t: number) => (t1 === t0 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const grid = [yMin, (yMin + yMax) / 2, yMax];

  const onMove = (e: PointerEvent) => {
    const svg = e.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(x(pts[i].t) - px) < Math.abs(x(pts[best].t) - px)) best = i;
    setHover(best);
  };

  const h = hover !== null ? pts[hover] : null;
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(g)} y2={y(g)} stroke="var(--line)" stroke-width={1} />
          <text x={PAD.l - 6} y={y(g) + 4} text-anchor="end" font-size="10" fill="var(--faint)" class="num">
            {Math.round(g)}
          </text>
        </g>
      ))}
      <text x={PAD.l} y={H - 6} font-size="10" fill="var(--faint)">
        {fmtShortDate(new Date(t0).toISOString())}
      </text>
      {t1 !== t0 && (
        <text x={W - PAD.r} y={H - 6} font-size="10" fill="var(--faint)" text-anchor="end">
          {fmtShortDate(new Date(t1).toISOString())}
        </text>
      )}
      <path d={d} fill="none" stroke="var(--accent)" stroke-width={2} stroke-linejoin="round" stroke-linecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={x(p.t)} cy={y(p.y)} r={4} fill="var(--accent)" stroke="var(--bg)" stroke-width={2} />
      ))}
      {h && (
        <g pointer-events="none">
          <line x1={x(h.t)} x2={x(h.t)} y1={PAD.t - 4} y2={H - PAD.b} stroke="var(--muted)" stroke-width={1} stroke-dasharray="2 3" />
          <circle cx={x(h.t)} cy={y(h.y)} r={6} fill="var(--accent)" stroke="var(--bg)" stroke-width={2} />
          <text
            x={Math.min(W - PAD.r, Math.max(PAD.l, x(h.t)))}
            y={12}
            font-size="11"
            font-weight="600"
            fill="var(--text)"
            text-anchor={x(h.t) > W * 0.7 ? 'end' : x(h.t) < W * 0.3 ? 'start' : 'middle'}
          >
            {fmtShortDate(new Date(h.t).toISOString())} · {fmtKg(Math.round(h.y * 10) / 10)} {props.unit} · {h.detail}
          </text>
        </g>
      )}
    </svg>
  );
}
