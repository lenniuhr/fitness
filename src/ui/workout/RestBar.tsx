// Rest timer bar at the bottom of the workout, only there while a rest runs, and
// the watcher that plays the end sound even while the workout is shrunk to the bar.

import { useEffect } from 'preact/hooks';
import { fmtClock } from '../../core/format';
import { markAlerted, playRestEndSound, remainingSec, rest, stopRest } from '../../state/rest';
import { nowSec } from '../../state/store';

export function RestBar() {
  const r = rest.value;
  if (!r) return null;
  const left = remainingSec(r, nowSec.value);
  const over = left <= 0;
  // The bar drains with the number, so both say how much rest is left.
  const pct = r.durationSec > 0 ? Math.min(100, Math.max(0, (left / r.durationSec) * 100)) : 0;
  return (
    <div class={`rest-bar ${over ? 'over' : ''}`}>
      <div class="track">
        <div class="fill" style={{ width: `${pct}%` }} />
      </div>
      <div class="row-between">
        <div>
          <div class="tiny muted">{over ? 'REST OVER' : 'REST'}</div>
          <div class="time num">{fmtClock(left)}</div>
        </div>
        <button class="btn" onClick={stopRest}>
          {over ? 'Done' : 'Skip'}
        </button>
      </div>
    </div>
  );
}

/** Mounted once at the app root, so the sound plays wherever the user is. */
export function RestWatcher() {
  const r = rest.value;
  const t = nowSec.value;
  useEffect(() => {
    if (r && !r.alerted && remainingSec(r, t) <= 0) {
      markAlerted();
      playRestEndSound();
    }
  }, [r, t]);
  return null;
}
