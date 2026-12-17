// Navigation: three tabs, each with its own stack of pushed screens, plus the
// running workout as a full-screen layer on top. In-memory on purpose: an
// installed iOS web app has no back button and no URL bar, and GitHub Pages
// cannot serve deep links without a 404 page trick.

import { signal } from '@preact/signals';
import type { AnchorId } from '../core/types';

export type Tab = 'home' | 'workout' | 'profile';

export type View =
  | { kind: 'settings' }
  /** With an anchor, the list starts at that muscle. */
  | { kind: 'anchors'; anchor?: AnchorId }
  | { kind: 'workoutDetail'; id: string }
  | { kind: 'exerciseDetail'; id: string }
  | { kind: 'templateEditor'; id: string }
  | { kind: 'stretchEditor' }
  | { kind: 'exerciseEditor'; id?: string };

export const tab = signal<Tab>('home');
export const stacks = signal<Record<Tab, View[]>>({ home: [], workout: [], profile: [] });

/** The full-screen workout layer; closing it shrinks the workout to a bar above the tabs. */
export const workoutOpen = signal(false);
/** The workout just finished, until Profile has shown it arriving in the list. */
export const arrivingWorkoutId = signal<string | null>(null);

/** The tabs' scroll area; a screen of the same kind keeps it, so it is sent back up by hand. */
function scrollToTop() {
  document.querySelector('.app .scroll-area')?.scrollTo(0, 0);
}

export function push(view: View) {
  stacks.value = { ...stacks.value, [tab.value]: [...stacks.value[tab.value], view] };
  scrollToTop();
}

export function pop() {
  const s = stacks.value[tab.value];
  if (s.length) stacks.value = { ...stacks.value, [tab.value]: s.slice(0, -1) };
}

/** Tapping the current tab again returns to its root, like iOS apps do. */
export function selectTab(t: Tab) {
  if (tab.value === t) stacks.value = { ...stacks.value, [t]: [] };
  tab.value = t;
  scrollToTop();
}

/** After "Finish": closes the workout and shows it as the new entry on top of the history in Profile. */
export function showFinished(workoutId: string) {
  workoutOpen.value = false;
  arrivingWorkoutId.value = workoutId;
  stacks.value = { ...stacks.value, profile: [] };
  tab.value = 'profile';
  scrollToTop();
}

export function openWorkout() {
  workoutOpen.value = true;
}
