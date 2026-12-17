// The set rows of the running workout: what each exercise card shows, ticked or
// not. Logged sets are part of the workout; open rows only live here, together
// with the numbers typed into them. They sit outside the cards because "Finish"
// and the marker of the next set look at all exercises at once, and because
// shrinking the workout to the bar must not lose typed numbers.

import { batch, signal } from '@preact/signals';
import { clock } from '../core/clock';
import { entryStart, preFatigue } from '../core/fatigue';
import { isOn, machineOf } from '../core/machines';
import { bodyweightAt, DEFAULT_BODYWEIGHT } from '../core/levels';
import { basisOf, bestPerSet, DEFAULT_REPS, findLastTimes, prefillRows, sessionsOf, workingSets, type PrefillRow, type Reference } from '../core/suggest';
import type { Entry, Exercise, SetLog, Workout } from '../core/types';
import { activeWorkout, bodyweight, exercisesById, workouts } from './store';
import { deleteSet, logSet, updateSet, type SetInput } from './workout';

/** One line of the set list. It is open until it is ticked; then `setId` points at the logged set. */
export interface Row extends PrefillRow {
  key: string;
  setId?: string;
}

/** Rows the user changed, per entry, exercise and machine. Until the app restarts; logged sets are in the database anyway. */
const ownRows = signal<ReadonlyMap<string, Row[]>>(new Map());
let addedRows = 0;

const exerciseOf = (entry: Entry) => (entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined);
const rowsKey = (entry: Entry) => {
  const ex = exerciseOf(entry);
  return `${entry.id}:${entry.exerciseId}:${(ex && machineOf(ex, entry.machineId)?.id) ?? ''}`;
};
const startOf = (entry: Entry) => entryStart(entry) ?? clock.nowIso();

/** The session whose numbers the open rows start from. */
export function basisFor(workout: Workout, entry: Entry, ex: Exercise): Reference | undefined {
  const { bucket } = preFatigue(workout, entry, ex, exercisesById.value);
  return basisOf(findLastTimes(workouts.value, ex.id, bucket, startOf(entry), workout.id, isOn(ex, entry.machineId)));
}

/** The "Previous" column: the recent best of each working set before this workout. */
export function previousSets(workout: Workout, entry: Entry, ex: Exercise): SetLog[] {
  const at = startOf(entry);
  const { bucket } = preFatigue(workout, entry, ex, exercisesById.value);
  const bodyLoad = ex.loadType === 'bodyweight' ? (bodyweightAt(bodyweight.value, at) ?? DEFAULT_BODYWEIGHT) : 0;
  return bestPerSet(sessionsOf(workouts.value, ex.id, at, workout.id, isOn(ex, entry.machineId)), bucket, bodyLoad);
}

/**
 * The rows of an entry. Until the first change they follow last time's numbers,
 * which can still change with the order of the exercises; from the first edit
 * on, the rows belong to the user.
 */
export function rowsOf(workout: Workout, entry: Entry): Row[] {
  const ex = exerciseOf(entry);
  if (!ex) return [];
  const logged = (s: SetLog): Row => ({ key: s.id, setId: s.id, weight: s.weight, reps: s.reps });
  const sets = workingSets(entry.sets);
  const own = ownRows.value.get(rowsKey(entry));
  // Every logged set must have a row; otherwise the memory is outdated (the
  // debug reset swaps the workout but keeps its ids) and would hide sets.
  if (own && sets.every((s) => own.some((r) => r.setId === s.id))) {
    return own.map((r) => {
      const set = r.setId ? sets.find((s) => s.id === r.setId) : undefined;
      return set ? { ...logged(set), key: r.key } : { ...r, setId: undefined };
    });
  }
  const open = prefillRows(basisFor(workout, entry, ex)).slice(sets.length);
  return [...sets.map(logged), ...open.map((r, i) => ({ ...r, key: `prefill-${i}` }))];
}

/** Changes the rows of one entry of the running workout. */
function change(entryId: string, fn: (rows: Row[]) => Row[]) {
  const workout = activeWorkout.value;
  const entry = workout?.entries.find((e) => e.id === entryId);
  if (!workout || !entry) return;
  batch(() => {
    const rows = fn(rowsOf(workout, entry));
    ownRows.value = new Map(ownRows.value).set(rowsKey(entry), rows);
  });
}

export function patchRow(entryId: string, key: string, patch: Partial<SetInput>) {
  change(entryId, (rows) =>
    rows.map((r) => {
      if (r.key !== key) return r;
      if (r.setId) updateSet(entryId, r.setId, patch);
      return { ...r, ...patch };
    }),
  );
}

/** Ticks or unticks a row. It keeps its place and its numbers in both states. */
export function toggleRow(entryId: string, key: string) {
  change(entryId, (rows) => {
    const i = rows.findIndex((r) => r.key === key);
    const row = rows[i];
    if (!row) return rows;
    if (row.setId) deleteSet(entryId, row.setId);
    const setId = row.setId ? undefined : logSet(entryId, row, rows.slice(0, i).findLast((r) => r.setId)?.setId);
    return rows.map((r) => (r === row ? { ...r, setId } : r));
  });
}

export function removeRow(entryId: string, key: string) {
  change(entryId, (rows) =>
    rows.filter((r) => {
      if (r.key === key && r.setId) deleteSet(entryId, r.setId);
      return r.key !== key;
    }),
  );
}

/** Adds a set that starts from the numbers of the last row. */
export function addRow(entryId: string) {
  change(entryId, (rows) => {
    const last = rows.at(-1);
    return [...rows, { key: `added-${addedRows++}`, weight: last?.weight ?? 0, reps: last?.reps ?? DEFAULT_REPS }];
  });
}

/**
 * The set to do next: the first open row of the exercise ticked last, then of
 * the ones below it, then of the ones skipped above.
 */
export function nextRow(workout: Workout): { entryId: string; key: string } | undefined {
  const { entries } = workout;
  const lastTick = (e: Entry) => e.sets.reduce((latest, s) => (s.loggedAt > latest ? s.loggedAt : latest), '');
  const from = entries.reduce((best, e, i) => (lastTick(e) > lastTick(entries[best]) ? i : best), 0);
  for (const entry of [...entries.slice(from), ...entries.slice(0, from)]) {
    const row = rowsOf(workout, entry).find((r) => !r.setId);
    if (row) return { entryId: entry.id, key: row.key };
  }
  return undefined;
}

/** How many sets are not ticked yet, over all chosen exercises. */
export function openSets(workout: Workout): number {
  return workout.entries.reduce((n, e) => n + rowsOf(workout, e).filter((r) => !r.setId).length, 0);
}
