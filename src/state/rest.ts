// Rest timer. Logging a set starts it automatically. It is kept in
// localStorage so closing and reopening the app mid-rest shows the right time.
// PWAs cannot alert while the phone is locked (accepted limit), so the app keeps
// the screen on with a wake lock and plays a short sound when rest is over.

import { signal } from '@preact/signals';
import { clock } from '../core/clock';

export interface RestState {
  startMs: number;
  durationSec: number;
  /** Set once the end sound has played, so it plays once per rest. */
  alerted: boolean;
}

const KEY = 'fitness.rest';

function load(): RestState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RestState) : null;
  } catch {
    return null;
  }
}

export const rest = signal<RestState | null>(load());

function save(state: RestState | null) {
  rest.value = state;
  try {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  } catch {
    /* timer still runs for this session */
  }
}

export function startRest(durationSec: number) {
  unlockAudio();
  save({ startMs: clock.nowMs(), durationSec, alerted: false });
}

export function adjustRest(deltaSec: number) {
  const r = rest.value;
  if (r) save({ ...r, durationSec: Math.max(0, r.durationSec + deltaSec), alerted: false });
}

export function stopRest() {
  save(null);
}

export function remainingSec(r: RestState, nowMs: number): number {
  return r.durationSec - (nowMs - r.startMs) / 1000;
}

export function markAlerted() {
  const r = rest.value;
  if (r) save({ ...r, alerted: true });
}

// ---------- sound ----------

let audio: AudioContext | null = null;

/**
 * iOS only lets a page play sound after a user gesture created or resumed the
 * AudioContext. Logging a set is such a gesture, so the context is unlocked
 * there and can beep later from the timer.
 */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    /* no sound available */
  }
}

/** Three short rising beeps: audible in a noisy gym without being shrill. */
export function playRestEndSound() {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime + 0.02;
    [880, 988, 1175].forEach((freq, i) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = t0 + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(gain).connect(audio!.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  } catch {
    /* no sound available */
  }
}
