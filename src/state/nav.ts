// Navigation: three tabs, each with its own stack of pushed screens, plus the
// running workout as a full-screen layer on top. In-memory on purpose: an
// installed iOS web app has no back button and no URL bar, and GitHub Pages
// cannot serve deep links without a 404 page trick.

import { signal } from '@preact/signals';

export type Tab = 'train' | 'history' | 'plan';

export type View =
  | { kind: 'settings' }
  | { kind: 'anchors' }
  | { kind: 'workoutDetail'; id: string }
  | { kind: 'exerciseDetail'; id: string }
  | { kind: 'templateEditor'; id: string }
  | { kind: 'exerciseEditor'; id?: string };

export const tab = signal<Tab>('train');
export const stacks = signal<Record<Tab, View[]>>({ train: [], history: [], plan: [] });

/** The full-screen workout layer; closing it shrinks the workout to a bar above the tabs. */
export const workoutOpen = signal(false);
/** Inside the workout layer: the entry being logged, or null for the slot list. */
export const loggingEntryId = signal<string | null>(null);
/** Inside the workout layer: the summary shown after "Finish". */
export const summaryWorkoutId = signal<string | null>(null);

export function push(view: View) {
  stacks.value = { ...stacks.value, [tab.value]: [...stacks.value[tab.value], view] };
  window.scrollTo(0, 0);
}

export function pop() {
  const s = stacks.value[tab.value];
  if (s.length) stacks.value = { ...stacks.value, [tab.value]: s.slice(0, -1) };
}

/** Tapping the current tab again returns to its root, like iOS apps do. */
export function selectTab(t: Tab) {
  if (tab.value === t) stacks.value = { ...stacks.value, [t]: [] };
  tab.value = t;
  window.scrollTo(0, 0);
}

export function openWorkout(entryId: string | null = null) {
  loggingEntryId.value = entryId;
  workoutOpen.value = true;
}
