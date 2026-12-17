// The running daily stretch: a clock over the steps of the routine, and the
// changes to the routine. Only in memory: a stretch lasts ten minutes, and a
// closed app simply starts over.

import { computed, signal } from '@preact/signals';
import { clock } from '../core/clock';
import { chain, dayKey, holdsAt, positionAt, startOfStep, steps, type Step } from '../core/stretching';
import type { Stretching } from '../core/types';
import { unlockAudio } from './rest';
import { nowMin, settings, updateSettings } from './store';

export interface StretchRun {
  /** Fixed at the start. */
  steps: Step[];
  /** Seconds already run before `sinceMs`. */
  baseSec: number;
  /** Null while paused. */
  sinceMs: number | null;
}

export const stretchRun = signal<StretchRun | null>(null);
export const stretching = computed(() => settings.value.stretching);
export const stretchChain = computed(() => chain(stretching.value.days, new Date(nowMin.value)));

export function updateStretching(patch: Partial<Stretching>) {
  updateSettings({ stretching: { ...stretching.value, ...patch } });
}

export function startStretching() {
  const list = steps(stretching.value);
  if (!list.length) return;
  unlockAudio();
  stretchRun.value = { steps: list, baseSec: 0, sinceMs: clock.nowMs() };
}

export function closeStretching() {
  stretchRun.value = null;
}

export function elapsedSec(run: StretchRun): number {
  return run.baseSec + (run.sinceMs === null ? 0 : (clock.nowMs() - run.sinceMs) / 1000);
}

export function pauseStretching() {
  const run = stretchRun.value;
  if (run && run.sinceMs !== null) stretchRun.value = { ...run, baseSec: elapsedSec(run), sinceMs: null };
}
export function resumeStretching() {
  const run = stretchRun.value;
  if (run && run.sinceMs === null) stretchRun.value = { ...run, sinceMs: clock.nowMs() };
}

function jumpTo(run: StretchRun, index: number) {
  stretchRun.value = { ...run, baseSec: startOfStep(run.steps, index), sinceMs: run.sinceMs === null ? null : clock.nowMs() };
}
/** Out of the pause into the hold, or out of the hold to what comes after it. */
export function skipForward() {
  const run = stretchRun.value;
  const at = run && positionAt(run.steps, elapsedSec(run));
  if (run && at) jumpTo(run, at.index + 1);
}
/** Back to the pause before this hold; from a pause, to the one before. */
export function skipBack() {
  const run = stretchRun.value;
  if (!run) return;
  const index = positionAt(run.steps, elapsedSec(run))?.index ?? run.steps.length;
  jumpTo(run, 2 * Math.max(0, run.steps[index]?.hold ? holdsAt(run.steps, index) : holdsAt(run.steps, index) - 1));
}

export function markStretchedToday() {
  const today = dayKey(clock.now());
  const { days } = stretching.value;
  if (!days.includes(today)) updateStretching({ days: [...days, today] });
}
