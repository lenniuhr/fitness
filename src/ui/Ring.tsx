// The über ring: the integer part of the level is the big number with its tier
// name, the fraction is the ring fill. A consistency bonus (v2) is drawn as a
// differently coloured segment after the fill, so strength and attendance stay
// distinguishable.

import { tierName } from '../core/levels';

export function Ring(props: { level: number; bonus?: number; size?: number; stroke?: number }) {
  const size = props.size ?? 220;
  const stroke = props.stroke ?? 14;
  const r = (size - stroke) / 2 - 4;
  const c = 2 * Math.PI * r;
  const whole = Math.min(10, Math.floor(props.level + 1e-9));
  const frac = whole >= 10 ? 1 : props.level - whole;
  const bonus = Math.max(0, Math.min(props.bonus ?? 0, 1 - frac));
  const center = size / 2;
  return (
    <div class="ring-btn" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={center} cy={center} r={r} fill="none" stroke="var(--line)" stroke-width={stroke} />
        <g transform={`rotate(-90 ${center} ${center})`}>
          {frac > 0 && (
            <circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke="var(--accent)"
              stroke-width={stroke}
              stroke-linecap="round"
              stroke-dasharray={`${Math.max(0.001, frac * c)} ${c}`}
              style={{ filter: 'drop-shadow(0 0 8px rgba(255,46,136,0.55))', transition: 'stroke-dasharray 0.8s ease' }}
            />
          )}
          {bonus > 0 && (
            <circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke="var(--bonus)"
              stroke-width={stroke}
              stroke-linecap="round"
              stroke-dasharray={`${bonus * c} ${c}`}
              stroke-dashoffset={-frac * c}
            />
          )}
        </g>
      </svg>
      <div class="ring-center">
        <div class="big num">{whole}</div>
        <div class="tier">{tierName(whole)}</div>
        <div class="frac num">{whole >= 10 ? 'top level' : `${Math.floor(frac * 100)}% to ${whole + 1}`}</div>
      </div>
    </div>
  );
}
