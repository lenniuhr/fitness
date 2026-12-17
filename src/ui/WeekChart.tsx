// Workout time per week as bars. One series, so one colour and no legend; the
// chosen week is full strength and its exact time stands above the chart. A tap
// or a finger moving across the bars chooses a week.

import { useState } from 'preact/hooks';
import { fmtDuration, fmtShortDate } from '../core/format';
import type { WeekTime } from '../core/weeks';

const W = 346;
const H = 152;
const LEFT = 30;
const BASE = 128;
const TOP = 14;
const BAR = 17;

export function WeekChart(props: { weeks: WeekTime[] }) {
  const { weeks } = props;
  const last = weeks.length - 1;
  const [chosen, setChosen] = useState(last);
  const week = weeks[chosen];
  const ago = last - chosen;

  const hours = Math.max(1, Math.ceil(Math.max(...weeks.map((w) => w.minutes)) / 60));
  // At most five lines, however much was trained.
  const step = Math.ceil(hours / 4);
  const top = Math.ceil(hours / step) * step;
  const slot = (W - LEFT - 4) / weeks.length;
  const y = (minutes: number) => BASE - (minutes / 60 / top) * (BASE - TOP);

  const choose = (e: PointerEvent) => {
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    setChosen(Math.max(0, Math.min(last, Math.floor((x - LEFT) / slot))));
  };

  return (
    <div class="week-chart">
      <div class="num">
        <b>{fmtDuration(week.minutes)}</b> <span class="muted">{ago === 0 ? 'this week' : `${ago} ${ago === 1 ? 'week' : 'weeks'} ago`}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Workout time per week: ${weeks.map((w) => `${fmtShortDate(w.start.toISOString())} ${fmtDuration(w.minutes)}`).join(', ')}`}
        onPointerDown={choose}
        onPointerMove={choose}
      >
        {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((h) => (
          <g key={h}>
            <line x1={LEFT} x2={W - 4} y1={y(h * 60)} y2={y(h * 60)} stroke="var(--line)" />
            <text x={LEFT - 8} y={y(h * 60) + 4} text-anchor="end" class="num">
              {h}h
            </text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const x = LEFT + i * slot + (slot - BAR) / 2;
          const height = BASE - y(w.minutes);
          const r = Math.min(4, height);
          const month = w.start.toLocaleString('en', { month: 'short' });
          const newMonth = i === 0 || weeks[i - 1].start.getMonth() !== w.start.getMonth();
          return (
            <g key={w.start.getTime()}>
              {height > 0 && (
                <path
                  d={`M${x},${BASE}v${r - height}q0,${-r} ${r},${-r}h${BAR - 2 * r}q${r},0 ${r},${r}v${height - r}z`}
                  // Mixed instead of see-through, so the grid does not show inside the bars.
                  fill={i === chosen ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 50%, var(--bg))'}
                />
              )}
              {newMonth && (
                <text x={x} y={H - 6}>
                  {month}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
