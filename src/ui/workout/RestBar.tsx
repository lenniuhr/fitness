// Rest timer bar fixed at the bottom of the workout view, and the watcher that
// plays the end sound even while the workout is shrunk to the bar.

import { useEffect } from 'preact/hooks';
import { fmtClock } from '../../core/format';
import { adjustRest, markAlerted, playRestEndSound, remainingSec, rest, startRest, stopRest } from '../../state/rest';
import { nowSec, settings } from '../../state/store';

export function RestBar() {
  const r = rest.value;
  const def = settings.value.defaultRestSec;
  if (!r) {
    return (
      <div class="rest-bar idle">
        <div class="row-between">
          <div>
            <div class="tiny muted">REST</div>
            <div class="time num">{fmtClock(def)}</div>
          </div>
          <div class="small faint" style={{ flex: 1 }}>
            Starts when you log a set
          </div>
          <button class="btn small ghost" onClick={() => startRest(def)}>
            Start
          </button>
        </div>
      </div>
    );
  }
  const left = remainingSec(r, nowSec.value);
  const over = left <= 0;
  const pct = r.durationSec > 0 ? Math.min(100, Math.max(0, (1 - left / r.durationSec) * 100)) : 100;
  return (
    <div class={`rest-bar ${over ? 'over' : ''}`}>
      <div class="track">
        <div class="fill" style={{ width: `${pct}%` }} />
      </div>
      <div class="row-between">
        <div>
          <div class="tiny muted">{over ? 'REST OVER' : 'REST'}</div>
          <div class="time num">{over ? `+${fmtClock(-left)}` : fmtClock(left)}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button class="btn small ghost num" onClick={() => adjustRest(-15)}>
            −15
          </button>
          <button class="btn small ghost num" onClick={() => adjustRest(15)}>
            +15
          </button>
          <button class="btn small" onClick={stopRest}>
            {over ? 'Done' : 'Skip'}
          </button>
        </div>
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
