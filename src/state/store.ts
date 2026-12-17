// App state. The current profile is loaded whole into signals; every change
// updates the signal first (so the UI reacts in the same frame) and then writes
// through to IndexedDB. Logic stays in src/core and only reads these values.

import { batch, computed, signal } from '@preact/signals';
import { BUFF_STEPS_PER_LEVEL, trainingBuff } from '../core/buff';
import { clock } from '../core/clock';
import { recomputeFatigue } from '../core/fatigue';
import { allAnchorStatuses, uberLevel } from '../core/levels';
import type { BodyweightEntry, Exercise, Settings, Template, Workout } from '../core/types';
import { DEFAULT_SETTINGS } from '../core/types';
import { alignLibrary } from '../data/alignAnchors';
import { seedExercises } from '../data/seedExercises';
import { ProfileDb, deleteProfileDb, type RecordStore, type Snapshot } from '../db/db';

export const MAIN_PROFILE = 'main';

// ---------- debug flag and profile choice ----------

const DEBUG_KEY = 'fitness.debug';
const PROFILE_KEY = 'fitness.profile';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* per-device convenience only */
  }
}

function readDebugFlag(): boolean {
  // ?debug=1 turns the panel on and remembers it, so the home-screen app (which
  // starts without a query string) keeps it; ?debug=0 turns it off again.
  const q = new URLSearchParams(location.search).get('debug');
  if (q === '1') safeSet(DEBUG_KEY, '1');
  if (q === '0') safeSet(DEBUG_KEY, null);
  return q === '1' || safeGet(DEBUG_KEY) === '1';
}

export const debugEnabled = signal(readDebugFlag());

// The panel can also be turned off in the address (?debug=0).
if (!debugEnabled.value && clock.isAltered()) clock.reset();

/** Debug "Inspect": shows computed values (e1RM, fatigue score, level fractions) next to the UI. */
export const inspectMode = signal(false);

export function setDebugEnabled(on: boolean) {
  safeSet(DEBUG_KEY, on ? '1' : null);
  debugEnabled.value = on;
  // A moved clock would put a wrong date on real workouts.
  if (!on) clock.reset();
  if (!on && profileId.value !== MAIN_PROFILE) void loadProfile(MAIN_PROFILE);
}

/**
 * Without the debug panel the app always opens the real profile, so a test
 * profile left active on the phone can never be mistaken for real training.
 */
export function initialProfile(): string {
  return debugEnabled.value ? (safeGet(PROFILE_KEY) ?? MAIN_PROFILE) : MAIN_PROFILE;
}

// ---------- time ----------

/** Updated every second: rest timer, workout duration. */
export const nowSec = signal(clock.nowMs());
/** Updated each minute and on every debug time change: levels, "3 days ago". */
export const nowMin = signal(clock.nowMs());

setInterval(() => {
  const ms = clock.nowMs();
  nowSec.value = ms;
  if (Math.floor(ms / 60000) !== Math.floor(nowMin.value / 60000)) nowMin.value = ms;
}, 1000);

clock.subscribe(() => {
  const ms = clock.nowMs();
  batch(() => {
    nowSec.value = ms;
    nowMin.value = ms;
  });
});

// ---------- profile data ----------

export const profileId = signal(MAIN_PROFILE);
export const ready = signal(false);
export const exercises = signal<Exercise[]>([]);
export const templates = signal<Template[]>([]);
export const workouts = signal<Workout[]>([]);
export const bodyweight = signal<BodyweightEntry[]>([]);
export const settings = signal<Settings>(DEFAULT_SETTINGS);
export const errorMessage = signal<string | null>(null);

export const exercisesById = computed(() => new Map(exercises.value.map((e) => [e.id, e])));
export const activeWorkout = computed(() => workouts.value.find((w) => !w.finishedAt));
export const finishedWorkouts = computed(() =>
  workouts.value.filter((w) => w.finishedAt).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)),
);
export const sortedTemplates = computed(() => [...templates.value].sort((a, b) => a.order - b.order));

export const anchorStatuses = computed(() =>
  allAnchorStatuses(exercises.value, workouts.value, bodyweight.value, new Date(nowMin.value)),
);
/** Strength alone: the average of the eight anchors. */
export const uber = computed(() => uberLevel(anchorStatuses.value));
export const buff = computed(() => trainingBuff(workouts.value, new Date(nowMin.value), settings.value.workoutsPerWeek));
/** The main level as shown: strength plus the training buff. */
export const level = computed(() => Math.min(10, uber.value + buff.value.steps / BUFF_STEPS_PER_LEVEL));

let db: ProfileDb | null = null;

export function reportError(err: unknown) {
  console.error(err);
  errorMessage.value = err instanceof Error ? err.message : String(err);
}

function apply(snapshot: Snapshot) {
  batch(() => {
    exercises.value = snapshot.exercises;
    templates.value = snapshot.templates;
    workouts.value = snapshot.workouts.map((w) => recomputeFatigue(w, exercisesById.value));
    bodyweight.value = snapshot.bodyweight;
    settings.value = snapshot.settings;
  });
}

/**
 * Opens a profile's database. A profile seen for the first time gets the
 * starting exercise library, or the generated data when a generator is given
 * (the debug panel's mock profiles).
 */
export async function loadProfile(id: string, generate?: () => Snapshot): Promise<void> {
  ready.value = false;
  db?.close();
  db = await ProfileDb.open(id);
  if (!(await db.getMeta('seeded'))) {
    if (generate) await db.replaceAll(generate());
    else {
      await db.putMany('exercises', seedExercises(clock.nowIso()));
      await db.setMeta('seeded', true);
    }
  }
  const loaded = await db.loadAll();
  const { changed, settings: aligned } = alignLibrary(loaded, clock.nowIso());
  if (changed.length) {
    await db.putMany('exercises', changed);
    loaded.exercises = changed.reduce(upsertById, loaded.exercises);
  }
  // Only after the exercises are saved, so an interrupted update runs again.
  if (aligned !== loaded.settings) {
    await db.setMeta('settings', aligned);
    loaded.settings = aligned;
  }
  apply(loaded);
  if (debugEnabled.value) safeSet(PROFILE_KEY, id);
  batch(() => {
    profileId.value = id;
    ready.value = true;
  });
}

/** Deletes a profile's database and opens it fresh (debug: reset a mock profile). */
export async function resetProfile(id: string, generate?: () => Snapshot): Promise<void> {
  if (id === MAIN_PROFILE) throw new Error('The real profile is never reset from the debug panel.');
  db?.close();
  db = null;
  await deleteProfileDb(id);
  await loadProfile(id, generate);
}

export function snapshot(): Snapshot {
  return {
    exercises: exercises.value,
    templates: templates.value,
    workouts: workouts.value,
    bodyweight: bodyweight.value,
    settings: settings.value,
  };
}

/** Replaces everything in the current profile (JSON import, simulation). */
export async function replaceProfileData(data: Snapshot): Promise<void> {
  if (!db) throw new Error('No profile is open.');
  // A backup can be older than the current anchor lifts and muscles.
  const { changed, settings: aligned } = alignLibrary(data, clock.nowIso());
  const snap = { ...data, exercises: changed.reduce(upsertById, data.exercises), settings: aligned };
  await db.replaceAll(snap);
  apply(snap);
}

function persist(store: RecordStore, value: { id: string }) {
  db?.put(store, value).catch(reportError);
}
function unpersist(store: RecordStore, id: string) {
  db?.delete(store, id).catch(reportError);
}
function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const copy = [...list];
  copy[i] = item;
  return copy;
}

export function saveExercise(ex: Exercise) {
  exercises.value = upsertById(exercises.value, ex);
  persist('exercises', ex);
}
export function deleteExercise(id: string) {
  exercises.value = exercises.value.filter((e) => e.id !== id);
  unpersist('exercises', id);
}
export function saveTemplate(t: Template) {
  templates.value = upsertById(templates.value, t);
  persist('templates', t);
}
export function deleteTemplate(id: string) {
  templates.value = templates.value.filter((t) => t.id !== id);
  unpersist('templates', id);
}
/** Every change goes through here, so the saved battery always fits the list. */
export function saveWorkout(changed: Workout) {
  const w = recomputeFatigue(changed, exercisesById.value);
  workouts.value = upsertById(workouts.value, w);
  persist('workouts', w);
}
export function deleteWorkout(id: string) {
  workouts.value = workouts.value.filter((w) => w.id !== id);
  unpersist('workouts', id);
}
export function saveBodyweight(b: BodyweightEntry) {
  bodyweight.value = upsertById(bodyweight.value, b);
  persist('bodyweight', b);
}
export function deleteBodyweight(id: string) {
  bodyweight.value = bodyweight.value.filter((b) => b.id !== id);
  unpersist('bodyweight', id);
}
export function updateSettings(patch: Partial<Settings>) {
  settings.value = { ...settings.value, ...patch };
  db?.setMeta('settings', settings.value).catch(reportError);
}

/** True when any workout references the exercise; such exercises cannot be deleted. */
export function exerciseInUse(id: string): boolean {
  return (
    workouts.value.some((w) => w.entries.some((e) => e.exerciseId === id)) ||
    templates.value.some((t) => t.slots.some((s) => s.exerciseIds.includes(id)))
  );
}
