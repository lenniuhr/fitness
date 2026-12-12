// The one clock. Every part of the app reads time from here, never from
// Date.now() directly, so the debug panel can freeze time or jump ahead by
// 16 hours, 56 hours or 8 weeks and every time-based rule follows along.
// The pure logic functions never call this: they take `now` as a parameter.

export interface ClockState {
  /** Milliseconds added to the real time. */
  offsetMs: number;
  /** When set, time stands still at this epoch value (offset not applied). */
  frozenAt: number | null;
}

const STORAGE_KEY = 'fitness.clock';

function loadState(): ClockState {
  // The debug clock survives reloads so a jumped-ahead test session stays
  // consistent. Storage can be missing or throw (private mode), hence the guard.
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClockState;
      if (typeof parsed.offsetMs === 'number') return parsed;
    }
  } catch {
    /* fall through to the real time */
  }
  return { offsetMs: 0, frozenAt: null };
}

let state: ClockState = loadState();
const listeners = new Set<() => void>();

function save() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* the clock still works for this session */
  }
  listeners.forEach((fn) => fn());
}

export const clock = {
  now(): Date {
    return new Date(clock.nowMs());
  },
  nowMs(): number {
    return state.frozenAt ?? Date.now() + state.offsetMs;
  },
  nowIso(): string {
    return clock.now().toISOString();
  },
  state(): ClockState {
    return { ...state };
  },
  /** True when the debug panel has moved or frozen time. */
  isAltered(): boolean {
    return state.offsetMs !== 0 || state.frozenAt !== null;
  },
  jump(ms: number) {
    if (state.frozenAt !== null) state = { ...state, frozenAt: state.frozenAt + ms };
    else state = { ...state, offsetMs: state.offsetMs + ms };
    save();
  },
  freeze() {
    state = { offsetMs: state.offsetMs, frozenAt: clock.nowMs() };
    save();
  },
  unfreeze() {
    // Keep the frozen moment as the new offset so unfreezing does not jump.
    if (state.frozenAt !== null) state = { offsetMs: state.frozenAt - Date.now(), frozenAt: null };
    save();
  },
  setTo(ms: number) {
    if (state.frozenAt !== null) state = { ...state, frozenAt: ms };
    else state = { ...state, offsetMs: ms - Date.now() };
    save();
  },
  reset() {
    state = { offsetMs: 0, frozenAt: null };
    save();
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const HOUR = 3600_000;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;
