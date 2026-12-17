// Keeps the screen on while a workout or the daily stretch runs, so the timer stays visible and
// its sound can play (a locked iPhone suspends the page). iOS releases the lock
// whenever the app is hidden, so it is requested again on every return.

import { effect } from '@preact/signals';
import { activeWorkout } from './store';
import { stretchRun } from './stretch';

const needed = () => !!activeWorkout.value || !!stretchRun.value;

let sentinel: WakeLockSentinel | null = null;

async function acquire() {
  if (sentinel || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    // Refused (low battery mode, unsupported): the workout still works.
    sentinel = null;
  }
}

async function release() {
  const s = sentinel;
  sentinel = null;
  await s?.release().catch(() => undefined);
}

export function startWakeLockManager() {
  effect(() => {
    if (needed()) void acquire();
    else void release();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && needed()) void acquire();
  });
}

/** For the debug inspector. */
export function wakeLockHeld(): boolean {
  return sentinel !== null;
}
