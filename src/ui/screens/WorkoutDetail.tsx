// A finished workout, editable afterwards. It shows the same cards as the
// running one: every set can be changed, sets and exercises are removed by
// swiping left. Name, end time and deleting the workout are at the bottom.

import { useRef, useState } from 'preact/hooks';
import { endAt } from '../../core/endTime';
import { fmtMinutes, fmtShortDate, fmtTime } from '../../core/format';
import { newId } from '../../core/ids';
import { canSplit } from '../../core/machines';
import type { Entry, SetLog } from '../../core/types';
import { pop, push } from '../../state/nav';
import { previousSets } from '../../state/setRows';
import { deleteWorkout, exercisesById, inspectMode, saveWorkout, workouts } from '../../state/store';
import { DEFAULT_REPS, workingSets } from '../../core/suggest';
import { ConfirmButton, Header, Screen } from '../components';
import { MachineSheet } from '../MachineSheet';
import { SwipeRow } from '../SwipeRow';
import { EntryHead, SetRow, SetTable } from '../workout/SetTable';

/**
 * The end of the workout, saved while it is typed. WHY on every event: iPhones
 * send input, change and blur for a time in another order than other browsers, or
 * leave some of them out, so waiting for a certain one loses the new time.
 */
function EndTime(props: { startedAt: string; finishedAt: string; onChange: (finishedAt: string) => void }) {
  const saved = fmtTime(props.finishedAt);
  /** What was typed and refused; it stays in the field until the field is left. */
  const [draft, setDraft] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  /** The end from before this edit: the wheel saves times it only passes, and a refused one must not leave such a time behind. */
  const before = useRef(props.finishedAt);

  const take = (e: Event) => {
    const value = (e.target as HTMLInputElement).value;
    const left = e.type === 'blur';
    if (value !== saved) {
      const finishedAt = endAt(props.startedAt, value);
      if (finishedAt) props.onChange(finishedAt);
      else if (props.finishedAt !== before.current) props.onChange(before.current);
      setRefused(!finishedAt);
      setDraft(finishedAt || left ? null : value);
    } else if (!left) {
      setDraft(null);
    }
  };

  return (
    <div class="field">
      <label>Ended</label>
      <input class="text-input" type="time" value={draft ?? saved} onFocus={() => (before.current = props.finishedAt)} onInput={take} onChange={take} onBlur={take} />
      <span class="small muted num">
        Started {fmtTime(props.startedAt)} · {fmtMinutes(props)}
      </span>
      {refused && (
        <div class="small" role="alert" style={{ marginTop: 4, color: 'var(--danger)' }}>
          Not saved: the end must be after the start, and at most 12 hours later.
        </div>
      )}
    </div>
  );
}

export function WorkoutDetail(props: { id: string }) {
  const w = workouts.value.find((x) => x.id === props.id);
  const [machineFor, setMachineFor] = useState<string | null>(null);
  if (!w) return <Header back title="Workout" />;

  const save = saveWorkout;
  const splitEntry = w.entries.find((e) => e.id === machineFor);
  const splitExercise = splitEntry?.exerciseId ? exercisesById.value.get(splitEntry.exerciseId) : undefined;
  const updateEntry = (entryId: string, fn: (e: Entry) => Entry) => {
    // The stored one, because adding a machine can just have changed other entries.
    const latest = workouts.value.find((x) => x.id === w.id) ?? w;
    save({ ...latest, entries: latest.entries.map((e) => (e.id === entryId ? fn(e) : e)) });
  };
  const updateSetIn = (entryId: string, setId: string, patch: Partial<SetLog>) =>
    updateEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  return (
    <Screen
      back
      title={
        <span>
          {w.name} <span class="muted" style={{ fontWeight: 500 }}>{fmtShortDate(w.startedAt)}</span>
        </span>
      }
    >
      {w.entries.map((entry) => {
        const ex = entry.exerciseId ? exercisesById.value.get(entry.exerciseId) : undefined;
        const sets = workingSets(entry.sets);
        // Nothing but warmups from an older version.
        if (sets.length === 0) return null;
        const previous = ex ? previousSets(w, entry, ex) : [];
        const removeEntry = () => save({ ...w, entries: w.entries.filter((e) => e.id !== entry.id) });
        const addSet = () => {
          const last = sets.at(-1);
          // A new set goes one second after the last one, so it stays inside the workout.
          const at = new Date(Date.parse(last?.loggedAt ?? w.startedAt) + 1000).toISOString();
          updateEntry(entry.id, (e) => ({ ...e, sets: [...e.sets, { id: newId(), weight: last?.weight ?? 0, reps: last?.reps ?? DEFAULT_REPS, loggedAt: at }] }));
        };
        return (
          <section key={entry.id} class="entry-card">
            <SwipeRow label={`Remove ${ex?.name ?? 'exercise'}`} onRemove={removeEntry}>
              <button style={{ width: '100%', textAlign: 'left' }} onClick={() => ex && push({ kind: 'exerciseDetail', id: ex.id })}>
                <EntryHead ex={ex} machineId={entry.machineId} bucket={entry.fatigueBucket} />
              </button>
            </SwipeRow>
            {ex && canSplit(ex) && !!ex.machines?.length && (
              <button class="machine-btn small muted" onClick={() => setMachineFor(entry.id)}>
                Change machine
              </button>
            )}
            {inspectMode.value && <div class="inspect pad">fatigue score {entry.fatigueScore?.toFixed(2) ?? '–'}</div>}
            <SetTable onAdd={addSet}>
              {sets.map((s, i) => (
                <SwipeRow
                  key={s.id}
                  label="Remove set"
                  onRemove={() => (sets.length > 1 ? updateEntry(entry.id, (e) => ({ ...e, sets: e.sets.filter((x) => x.id !== s.id) })) : removeEntry())}
                >
                  <SetRow ex={ex} set={s} no={i + 1} previous={previous[i]} onChange={(patch) => updateSetIn(entry.id, s.id, patch)} />
                </SwipeRow>
              ))}
            </SetTable>
          </section>
        );
      })}

      <div class="field">
        <label>Name</label>
        <input class="text-input" value={w.name} onChange={(e) => save({ ...w, name: (e.target as HTMLInputElement).value || w.name })} />
      </div>
      {w.finishedAt && <EndTime startedAt={w.startedAt} finishedAt={w.finishedAt} onChange={(finishedAt) => save({ ...w, finishedAt })} />}

      <div class="pad" style={{ marginTop: 36 }}>
        <ConfirmButton
          label="Delete workout"
          confirmLabel="Tap again to delete this workout"
          onConfirm={() => {
            deleteWorkout(w.id);
            pop();
          }}
        />
      </div>
      {splitEntry && splitExercise && (
        <MachineSheet
          ex={splitExercise}
          machineId={splitEntry.machineId}
          workoutId={w.id}
          onClose={() => setMachineFor(null)}
          onPick={(machineId) => {
            updateEntry(splitEntry.id, (e) => ({ ...e, machineId }));
            setMachineFor(null);
          }}
        />
      )}
    </Screen>
  );
}
